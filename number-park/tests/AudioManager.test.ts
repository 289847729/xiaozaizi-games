import { describe, expect, it, vi } from 'vitest';
import { AUDIO_CONFIG } from '../src/config';
import { AudioManager, type SoundBackend, type SoundInstanceLike } from '../src/core/AudioManager';

class FakeSoundInstance implements SoundInstanceLike {
  public stopped = false;
  public destroyed = false;
  public volume = 1;
  private onComplete?: () => void;

  play = vi.fn();
  stop = vi.fn(() => {
    this.stopped = true;
    return true;
  });
  setVolume = vi.fn((v: number) => {
    this.volume = v;
  });
  once = vi.fn((_event: 'complete', fn: () => void) => {
    this.onComplete = fn;
  });
  destroy = vi.fn(() => {
    this.destroyed = true;
  });

  triggerComplete(): void {
    this.onComplete?.();
  }
}

function createFakeBackend(existingKeys: string[]) {
  const keys = new Set(existingKeys);
  const created = new Map<string, FakeSoundInstance[]>();
  const sfxPlayed: Array<{ key: string; volume: number }> = [];

  const backend: SoundBackend = {
    hasAudio: (key) => keys.has(key),
    add: (key) => {
      if (!keys.has(key)) return null;
      const inst = new FakeSoundInstance();
      const list = created.get(key) ?? [];
      list.push(inst);
      created.set(key, list);
      return inst;
    },
    playSfx: (key, volume) => {
      sfxPlayed.push({ key, volume });
    },
  };

  return { backend, created, sfxPlayed };
}

describe('AudioManager', () => {
  it('interrupts previous voice queue when a new voice or immediate hover read plays', () => {
    const { backend, created } = createFakeBackend(['q.1', 'q.2', 'num.5']);
    const audio = new AudioManager(backend);
    const done = vi.fn();

    audio.playSequence(['q.1', 'q.2'], done);
    const firstInst = created.get('q.1')![0];
    expect(firstInst.play).toHaveBeenCalledTimes(1);
    expect(audio.lastSpokenKey).toBe('q.1');

    // 悬停朗读立即打断
    audio.speakNumber(5);
    expect(firstInst.stop).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
    expect(audio.lastSpokenKey).toBe('num.5');

    const numInst = created.get('num.5')![0];
    numInst.triggerComplete();
    expect(created.has('q.2')).toBe(false);
  });

  it('skips missing audio keys gracefully and invokes onComplete', () => {
    const { backend, created } = createFakeBackend(['num.1', 'num.3']);
    const audio = new AudioManager(backend);
    const done = vi.fn();

    audio.playSequence(['num.1', 'missing.key', 'num.3'], done);
    created.get('num.1')![0].triggerComplete();
    created.get('num.3')![0].triggerComplete();

    expect(done).toHaveBeenCalledTimes(1);
    expect(audio.spokenHistory).toEqual(['num.1', 'missing.key', 'num.3']);
  });

  it('ducks BGM during voice playback and plays SFX without interrupting voice', () => {
    const { backend, created, sfxPlayed } = createFakeBackend(['bgm', 'num.2', 'sfx.click']);
    const audio = new AudioManager(backend);

    audio.attachBgm('bgm');
    const bgmInst = created.get('bgm')![0];

    audio.speakNumber(2);
    expect(bgmInst.setVolume).toHaveBeenCalledWith(AUDIO_CONFIG.bgmVolumeDucked);

    audio.playSfx('sfx.click');
    expect(sfxPlayed).toEqual([{ key: 'sfx.click', volume: AUDIO_CONFIG.sfxVolume }]);
    expect(created.get('num.2')![0].stop).not.toHaveBeenCalled();

    created.get('num.2')![0].triggerComplete();
    expect(bgmInst.setVolume).toHaveBeenCalledWith(AUDIO_CONFIG.bgmVolumeNormal);
  });

  it('blocks hover reads while demo/intro lock is active and restores after unlock', () => {
    const { backend, created } = createFakeBackend(['fb.demo', 'num.5', 'num.8']);
    const audio = new AudioManager(backend);

    audio.playVoice('fb.demo');
    audio.setHoverBlocked(true);
    audio.speakNumber(5, undefined, { isHover: true });

    expect(created.has('num.5')).toBe(false);
    expect(audio.lastSpokenKey).toBe('fb.demo');

    audio.setHoverBlocked(false);
    audio.speakNumber(8, undefined, { isHover: true });
    expect(created.has('num.8')).toBe(true);
    expect(audio.lastSpokenKey).toBe('num.8');
  });
});
