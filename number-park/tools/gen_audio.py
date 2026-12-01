import re
import asyncio
import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Dict, List, Tuple

import edge_tts

VOICE = "zh-CN-YunxiaNeural"
RATE = "-10%"
DEFAULT_PROXY = "http://127.0.0.1:7897"
FFMPEG_BIN = os.environ.get("FFMPEG_BIN", "/opt/homebrew/bin/ffmpeg")
FFPROBE_BIN = os.environ.get("FFPROBE_BIN", "/opt/homebrew/bin/ffprobe")
SILENCE_FILTER = (
    "silenceremove=start_periods=1:start_duration=0:start_threshold=-40dB,"
    "areverse,"
    "silenceremove=start_periods=1:start_duration=0:start_threshold=-40dB,"
    "areverse"
)


def compute_hash(text: str) -> str:
    payload = f"{VOICE}|{RATE}|{SILENCE_FILTER}|{text}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


PRIVATE_KEY = re.compile(r"^theme\.ultraman\.item\.|^act\.(add|sub)\.item-\d+$")


def resolve_output_path(audio_root: Path, key: str) -> Path:
    # 与 src/core/audioPath.ts 一致：奥特曼物件名来自用户自备的 items.json，写到不进 git 的 private 目录
    if PRIVATE_KEY.search(key):
        return audio_root / "private" / "ultraman" / f"{key}.mp3"
    if key.startswith("theme."):
        parts = key.split(".", 2)
        if len(parts) >= 3:
            return audio_root / "themes" / parts[1] / f"{key}.mp3"
    return audio_root / "common" / f"{key}.mp3"


def probe_duration(path: Path) -> float:
    if not Path(FFPROBE_BIN).exists():
        return 1.0
    try:
        res = subprocess.run(
            [
                FFPROBE_BIN,
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                str(path),
            ],
            capture_output=True,
            text=True,
            check=True,
        )
        return float(res.stdout.strip() or "0")
    except Exception:
        return 0.0


def trim_silence(raw_path: Path, out_path: Path) -> float:
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_trimmed = out_path.with_suffix(".tmp.mp3")
    subprocess.run(
        [
            FFMPEG_BIN,
            "-y",
            "-i",
            str(raw_path),
            "-af",
            SILENCE_FILTER,
            "-codec:a",
            "libmp3lame",
            "-q:a",
            "4",
            str(tmp_trimmed),
        ],
        capture_output=True,
        check=True,
    )
    dur = probe_duration(tmp_trimmed)
    if dur < 0.08:
        shutil.copy2(raw_path, out_path)
        tmp_trimmed.unlink(missing_ok=True)
        return probe_duration(out_path)
    shutil.move(str(tmp_trimmed), str(out_path))
    return dur


async def synth_one(
    sem: asyncio.Semaphore,
    key: str,
    text: str,
    out_path: Path,
    proxy: str | None,
    tmp_dir: Path,
) -> Tuple[str, float]:
    async with sem:
        raw_path = tmp_dir / f"{key}.raw.mp3"
        last_err: Exception | None = None
        for attempt in range(3):
            proxies_to_try: List[str | None] = (
                [proxy] if proxy else [None, DEFAULT_PROXY]
            )
            for p in proxies_to_try:
                try:
                    kwargs = {"rate": RATE}
                    if p:
                        kwargs["proxy"] = p
                    comm = edge_tts.Communicate(text, VOICE, **kwargs)
                    await asyncio.wait_for(comm.save(str(raw_path)), timeout=25)
                    if raw_path.exists() and raw_path.stat().st_size > 200:
                        dur = await asyncio.to_thread(trim_silence, raw_path, out_path)
                        raw_path.unlink(missing_ok=True)
                        return key, dur
                except Exception as exc:
                    last_err = exc
            await asyncio.sleep(1.0 * (2**attempt))
        raise RuntimeError(f"Failed to synthesize {key} ({text}): {last_err}")


async def run_batch(args: argparse.Namespace) -> int:
    project_dir = Path(__file__).resolve().parent.parent
    manifest_path = Path(args.manifest) if args.manifest else project_dir / "tools" / "audio-manifest.json"
    cache_path = project_dir / "tools" / ".audio-cache.json"
    audio_root = project_dir / "public" / "audio"

    if not Path(FFMPEG_BIN).exists():
        print(f"ERROR: ffmpeg not found at {FFMPEG_BIN}", file=sys.stderr)
        return 1

    manifest: Dict[str, str] = json.loads(manifest_path.read_text(encoding="utf-8"))
    cache: Dict[str, str] = {}
    if cache_path.exists() and not args.force:
        try:
            cache = json.loads(cache_path.read_text(encoding="utf-8"))
        except Exception:
            cache = {}

    todo: List[Tuple[str, str, Path, str]] = []
    skipped = 0
    for key, text in manifest.items():
        h = compute_hash(text)
        out_path = resolve_output_path(audio_root, key)
        if not args.force and cache.get(key) == h and out_path.exists() and out_path.stat().st_size > 200:
            skipped += 1
            continue
        todo.append((key, text, out_path, h))

    print(f"Manifest entries: {len(manifest)} | Up-to-date skipped: {skipped} | To generate: {len(todo)}")
    if not todo:
        return 0

    sem = asyncio.Semaphore(args.concurrency)
    with tempfile.TemporaryDirectory(prefix="np-audio-") as td:
        tmp_dir = Path(td)
        tasks = [
            synth_one(sem, key, text, out_path, args.proxy, tmp_dir)
            for key, text, out_path, _ in todo
        ]
        done = 0
        key_to_hash = {k: h for k, _, _, h in todo}
        for coro in asyncio.as_completed(tasks):
            key, dur = await coro
            done += 1
            cache[key] = key_to_hash[key]
            if done % 10 == 0:
                cache_path.write_text(json.dumps(cache, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            if done % 20 == 0 or done == len(todo):
                print(f"  [{done}/{len(todo)}] generated {key} ({dur:.2f}s)")

    cache_path.write_text(json.dumps(cache, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Done. Generated {len(todo)} files; cache saved to {cache_path}")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate trimmed Edge TTS audio from audio-manifest.json")
    parser.add_argument("--manifest", help="Path to audio-manifest.json")
    parser.add_argument("--proxy", default=None, help="HTTP proxy URL (e.g. http://127.0.0.1:7897)")
    parser.add_argument("--concurrency", type=int, default=4, help="Concurrent TTS requests")
    parser.add_argument("--force", action="store_true", help="Regenerate all entries")
    args = parser.parse_args()
    sys.exit(asyncio.run(run_batch(args)))


if __name__ == "__main__":
    main()
