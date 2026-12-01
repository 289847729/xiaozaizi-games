#!/usr/bin/env node
/**
 * check_assets.mjs — M6 素材检查（§8.2）。npm run verify 的第一步。
 * 对 src/themes/*.ts 里引用的每个图片检查：文件存在、是 PNG、尺寸合规；物件 / 主角 / 踏脚石带透明通道；
 * 每个开源主题在 public/assets/CREDITS.md 里写了来源。
 * 奥特曼（私有主题）只报告缺哪些文件，不算失败：缺文件时游戏会自动隐藏它。
 * 退出码：0 = 通过，1 = 有问题。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const themesDir = path.join(root, 'src', 'themes');
const publicDir = path.join(root, 'public');
const credits = fs.readFileSync(path.join(publicDir, 'assets', 'CREDITS.md'), 'utf-8');

/** 读 PNG 头：宽、高、颜色类型（6 = RGBA，4 = 灰度 + 透明）。 */
function pngInfo(file) {
  const buf = Buffer.alloc(33);
  const fd = fs.openSync(file, 'r');
  fs.readSync(fd, buf, 0, 33, 0);
  fs.closeSync(fd);
  if (buf.toString('hex', 0, 8) !== '89504e470d0a1a0a') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), colorType: buf[25] };
}

const problems = [];
const notes = [];

for (const file of fs.readdirSync(themesDir).filter((f) => f.endsWith('.ts') && !['types.ts', 'index.ts'].includes(f))) {
  const src = fs.readFileSync(path.join(themesDir, file), 'utf-8');
  const id = /id:\s*'([a-z]+)'/.exec(src)?.[1];
  const isPrivate = /private:\s*true/.test(src);
  const refs = [...src.matchAll(/'(assets\/[^']+\.png)'/g)].map((m) => m[1]);
  const missing = [];
  for (const ref of refs) {
    const abs = path.join(publicDir, ref);
    const name = path.basename(ref, '.png');
    if (!fs.existsSync(abs)) {
      missing.push(path.basename(ref));
      continue;
    }
    const info = pngInfo(abs);
    if (!info) {
      problems.push(`${id}: ${ref} 不是 PNG`);
      continue;
    }
    const size = `${info.width}×${info.height}`;
    if (name === 'bg' && (info.width !== 1920 || info.height !== 1080)) problems.push(`${id}: ${ref} 应为 1920×1080，实际 ${size}`);
    else if (name === 'cover' && (info.width !== 480 || info.height !== 480)) problems.push(`${id}: ${ref} 应为 480×480，实际 ${size}`);
    else if (name !== 'bg' && name !== 'cover') {
      if (Math.max(info.width, info.height) > 512) problems.push(`${id}: ${ref} 太大（${size}），物件 / 主角长边应为 256 左右`);
      if (info.colorType !== 6 && info.colorType !== 4) problems.push(`${id}: ${ref} 没有透明通道`);
    }
  }
  if (isPrivate) {
    notes.push(missing.length ? `${id}（私有）缺少 ${missing.length} 个文件，游戏中会自动隐藏：${missing.join(', ')}` : `${id}（私有）素材齐全`);
  } else {
    for (const m of missing) problems.push(`${id}: 缺少 ${m}`);
    if (!credits.includes(`assets/themes/${id}/`)) problems.push(`${id}: CREDITS.md 没有写 public/assets/themes/${id}/ 的来源`);
    notes.push(`${id}: ${refs.length} 个图片已检查`);
  }
}

for (const n of notes) console.log(`[assets] ${n}`);
if (problems.length) {
  for (const p of problems) console.error(`[assets] ✗ ${p}`);
  process.exit(1);
}
console.log('[assets] ✓ 素材检查通过');
