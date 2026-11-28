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

  it('records the key of a voice that gets cut off by the next play call (§6.3 diagnostics)', () => {
    const { backend, created } = createFakeBackend(['act.add.rabbit', 'eq.add.3.2']);
    const audio = new AudioManager(backend);

    audio.playVoice('act.add.rabbit');
    // 动作语音还没播完就读题 —— 这正是 §6.3 要避免的“自动旁白互相打断”
    audio.playVoice('eq.add.3.2');

    expect(audio.interruptedKeys).toEqual(['act.add.rabbit']);
    expect(created.get('act.add.rabbit')![0].stop).toHaveBeenCalledTimes(1);

    // 正常播完再播下一条：不记为打断
    created.get('eq.add.3.2')![0].triggerComplete();
    audio.playVoice('eq.add.3.2');
    expect(audio.interruptedKeys).toEqual(['act.add.rabbit']);

    audio.clearInterruptedKeys();
    expect(audio.interruptedKeys).toEqual([]);
  });

  it('a queued sequence plays each segment after the previous one completes without recording interruptions', () => {
    const { backend, created } = createFakeBackend(['ans.add.3.2', 'praise.common.1']);
    const audio = new AudioManager(backend);
    const done = vi.fn();

    audio.playSequence(['ans.add.3.2', 'praise.common.1'], done);
    created.get('ans.add.3.2')![0].triggerComplete();
    created.get('praise.common.1')![0].triggerComplete();

    expect(done).toHaveBeenCalledTimes(1);
    expect(audio.interruptedKeys).toEqual([]);
    expect(audio.spokenHistory).toEqual(['ans.add.3.2', 'praise.common.1']);
  });

  it('menu BGM: fades in once, is shared across menu pages, ducks under voice and fades out on game entry', () => {
    const { backend, created } = createFakeBackend(['bgm.menu', 'num.2']);
    const audio = new AudioManager(backend);

    // 用手动 tween 替代 Phaser 场景 tween，只验证调用约定
    const tweens: Array<{ targets: { v: number }; v: number; onComplete?: () => void; onUpdate?: () => void }> = [];
    const fakeScene = {
      tweens: {
        add: (t: (typeof tweens)[number]) => {
          tweens.push(t);
          return t;
        },
        killTweensOf: vi.fn(),
      },
    } as unknown as Parameters<AudioManager['startMenuBgm']>[0];

    audio.startMenuBgm(fakeScene);
    const bgmInst = created.get('bgm.menu')![0];
    expect(bgmInst.play).toHaveBeenCalledTimes(1);
    // 进入第二个菜单页：不新建实例，只再发起一次淡入（接续当前音量）
    audio.startMenuBgm(fakeScene);
    expect(created.get('bgm.menu')).toHaveLength(1);

    // 模拟淡入完成（把所有已发起的淡入 tween 都走完）
    for (const t of tweens) {
      t.targets.v = 0.2;
      t.onUpdate?.();
      t.onComplete?.();
    }
    expect(bgmInst.setVolume).toHaveBeenLastCalledWith(0.2);
    expect(tweens[0].targets.v).toBeCloseTo(0.2);

    // 语音播放时压低（无淡变进行中）
    audio.speakNumber(2);
    expect(bgmInst.setVolume).toHaveBeenLastCalledWith(AUDIO_CONFIG.bgmVolumeDucked);
    created.get('num.2')![0].triggerComplete();
    expect(bgmInst.setVolume).toHaveBeenLastCalledWith(AUDIO_CONFIG.bgmVolumeNormal);

    // 进入做题页：淡出到 0 后停止并销毁
    audio.fadeOutMenuBgm(fakeScene, 500);
    const fadeOut = tweens[tweens.length - 1];
    fadeOut.targets.v = 0;
    fadeOut.onUpdate?.();
    fadeOut.onComplete?.();
    expect(bgmInst.setVolume).toHaveBeenLastCalledWith(0);
    expect(bgmInst.stop).toHaveBeenCalledTimes(1);
    expect(bgmInst.destroy).toHaveBeenCalledTimes(1);
    expect(audio.isBgmPlaying()).toBe(false);

    // 回到菜单页：重新创建并淡入
    audio.startMenuBgm(fakeScene);
    expect(created.get('bgm.menu')).toHaveLength(2);
    expect(audio.isBgmPlaying()).toBe(true);
  });
});
