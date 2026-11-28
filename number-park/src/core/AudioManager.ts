import type Phaser from 'phaser';
import { AUDIO_CONFIG, REGISTRY_KEYS } from '../config';

/** §M3.1：语音回调超时兜底的最长时间（毫秒）。 */
const VOICE_CALLBACK_MAX_TIMEOUT_MS = 6000;

/** 尝试从缓存读取音频时长（秒）；无法确定时返回 undefined。 */
function getAudioDurationSec(scene: Phaser.Scene, key: string): number | undefined {
  const data = scene.cache.audio.get(key);
  if (data && typeof data === 'object' && 'duration' in data) {
    const dur = (data as { duration: number }).duration;
    if (typeof dur === 'number' && dur > 0 && Number.isFinite(dur)) return dur;
  }
  return undefined;
}

/** 计算语音序列的超时时间：各段时长之和 + 1 秒，最长 6 秒。 */
export function computeVoiceTimeoutMs(scene: Phaser.Scene, keys: readonly string[]): number {
  let total = 0;
  for (const key of keys) {
    const dur = getAudioDurationSec(scene, key);
    if (dur === undefined) return VOICE_CALLBACK_MAX_TIMEOUT_MS;
    total += dur;
  }
  return Math.min(VOICE_CALLBACK_MAX_TIMEOUT_MS, Math.round((total + 1) * 1000));
}

/**
 * §M3.1：播放语音序列并在回调上加超时兜底。
 * 超时时间 = 各段时长之和 + 1 秒（最长 6 秒）；超时后照常调用 onComplete。
 * 返回兜底计时器，调用方可加入自己的清理列表。
 */
export function playSequenceWithFallback(
  scene: Phaser.Scene,
  audio: AudioManager,
  keys: string[],
  onComplete: () => void,
): Phaser.Time.TimerEvent {
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    timer.remove();
    onComplete();
  };
  const timeoutMs = computeVoiceTimeoutMs(scene, keys);
  const timer = scene.time.delayedCall(timeoutMs, finish);
  audio.playSequence(keys, finish);
  return timer;
}

/** 单条语音 + 超时兜底的便捷封装。 */
export function playVoiceWithFallback(
  scene: Phaser.Scene,
  audio: AudioManager,
  key: string,
  onComplete: () => void,
): Phaser.Time.TimerEvent {
  return playSequenceWithFallback(scene, audio, [key], onComplete);
}

/** speakNumber + 超时兜底的便捷封装。 */
export function speakNumberWithFallback(
  scene: Phaser.Scene,
  audio: AudioManager,
  n: number,
  onComplete: () => void,
): Phaser.Time.TimerEvent {
  const clamped = Math.max(0, Math.min(100, Math.floor(n)));
  return playSequenceWithFallback(scene, audio, [`num.${clamped}`], onComplete);
}

export interface SoundInstanceLike {
  play(config?: { volume?: number; loop?: boolean }): boolean | void;
  stop(): boolean | void;
  setVolume?(volume: number): void;
  once(event: 'complete', fn: () => void): void;
  destroy(): void;
}

export interface SoundBackend {
  hasAudio(key: string): boolean;
  add(key: string, config?: { volume?: number; loop?: boolean }): SoundInstanceLike | null;
  playSfx(key: string, volume: number): void;
  unlock?(): void;
}

function createPhaserBackend(scene: Phaser.Scene): SoundBackend {
  return {
    hasAudio(key: string): boolean {
      return scene.cache.audio.exists(key);
    },
    add(key: string, config?: { volume?: number; loop?: boolean }): SoundInstanceLike | null {
      if (!scene.cache.audio.exists(key)) return null;
      const snd = scene.sound.add(key, config);
      return {
        play: (cfg) => snd.play(cfg),
        stop: () => snd.stop(),
        setVolume: (v) => {
          if ('setVolume' in snd && typeof snd.setVolume === 'function') {
            snd.setVolume(v);
          }
        },
        once: (event, fn) => {
          snd.once(event, fn);
        },
        destroy: () => snd.destroy(),
      };
    },
    playSfx(key: string, volume: number): void {
      if (!scene.cache.audio.exists(key)) return;
      scene.sound.play(key, { volume });
    },
    unlock(): void {
      const mgr = scene.sound as Phaser.Sound.WebAudioSoundManager;
      if (mgr.context?.state === 'suspended') {
        void mgr.context.resume().catch(() => undefined);
      }
    },
  };
}

/** 统一音频管理器：支持队列播放、高优先级打断（悬停/计数）、安全缺键跳过及 BGM 避让。 */
export class AudioManager {
  private readonly backend: SoundBackend;
  private currentVoice: SoundInstanceLike | null = null;
  private bgm: SoundInstanceLike | null = null;
  private queue: string[] = [];
  private onQueueDone?: () => void;
  private playToken = 0;
  private visibilityBound = false;
  private hoverBlocked = false;

  public lastSpokenKey: string | null = null;
  public readonly spokenHistory: string[] = [];

  constructor(backend: SoundBackend) {
    this.backend = backend;
  }

  static get(scene: Phaser.Scene): AudioManager {
    const existing = scene.game.registry.get(REGISTRY_KEYS.AUDIO) as AudioManager | undefined;
    if (existing) return existing;

    const mgr = new AudioManager(createPhaserBackend(scene));
    mgr.bindFocusRecovery(scene);
    scene.game.registry.set(REGISTRY_KEYS.AUDIO, mgr);
    return mgr;
  }

  private bindFocusRecovery(scene: Phaser.Scene): void {
    if (this.visibilityBound) return;
    this.visibilityBound = true;

    const resume = () => this.backend.unlock?.();
    scene.game.events.on('focus', resume);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') resume();
      });
    }
  }

  unlock(): void {
    this.backend.unlock?.();
  }

  setHoverBlocked(blocked: boolean): void {
    this.hoverBlocked = blocked;
  }

  isHoverBlocked(): boolean {
    return this.hoverBlocked;
  }

  /** 普通语音：打断当前正在播放的语音并播放。 */
  playVoice(key: string, onComplete?: () => void): void {
    this.playSequence([key], onComplete);
  }

  /** 顺序播报多条语音；新队列会打断旧队列。 */
  playSequence(keys: string[], onComplete?: () => void): void {
    this.stopVoiceInternal();
    this.queue = [...keys];
    this.onQueueDone = onComplete;
    this.playNextInQueue(this.playToken);
  }

  /** 悬停朗读与计数朗读：最高优先级，立即打断一切语音；讲解期间若为悬停则不打断。 */
  playImmediate(key: string, options?: { isHover?: boolean }): void {
    if (options?.isHover && this.hoverBlocked) return;
    this.playSequence([key]);
  }

  speakNumber(n: number, onComplete?: () => void, options?: { isHover?: boolean }): void {
    if (options?.isHover && this.hoverBlocked) return;
    const clamped = Math.max(0, Math.min(100, Math.floor(n)));
    this.playSequence([`num.${clamped}`], onComplete);
  }

  speakNav(key: string): void {
    this.playImmediate(key);
  }

  /** 播放音效：不打断语音。 */
  playSfx(key: string): void {
    if (!this.backend.hasAudio(key)) return;
    this.backend.playSfx(key, AUDIO_CONFIG.sfxVolume);
  }

  stopVoice(): void {
    this.hoverBlocked = false;
    this.stopVoiceInternal();
  }

  private stopVoiceInternal(): void {
    this.playToken += 1;
    this.queue = [];
    this.onQueueDone = undefined;
    if (this.currentVoice) {
      this.currentVoice.stop();
      this.currentVoice.destroy();
      this.currentVoice = null;
    }
    this.restoreBgmVolume();
  }

  attachBgm(key: string): void {
    if (this.bgm) {
      this.bgm.stop();
      this.bgm.destroy();
      this.bgm = null;
    }
    const snd = this.backend.add(key, { loop: true, volume: AUDIO_CONFIG.bgmVolumeNormal });
    if (snd) {
      this.bgm = snd;
      snd.play({ loop: true, volume: AUDIO_CONFIG.bgmVolumeNormal });
    }
  }

  private duckBgmVolume(): void {
    this.bgm?.setVolume?.(AUDIO_CONFIG.bgmVolumeDucked);
  }

  private restoreBgmVolume(): void {
    this.bgm?.setVolume?.(AUDIO_CONFIG.bgmVolumeNormal);
  }

  private recordSpoken(key: string): void {
    this.lastSpokenKey = key;
    this.spokenHistory.push(key);
    if (this.spokenHistory.length > 50) {
      this.spokenHistory.shift();
    }
  }

  private playNextInQueue(token: number): void {
    if (token !== this.playToken) return;

    while (this.queue.length > 0) {
      const nextKey = this.queue.shift()!;
      this.recordSpoken(nextKey);

      if (!this.backend.hasAudio(nextKey)) {
        continue;
      }

      const inst = this.backend.add(nextKey, { volume: AUDIO_CONFIG.voiceVolume });
      if (!inst) {
        continue;
      }

      this.currentVoice = inst;
      this.duckBgmVolume();
      inst.once('complete', () => {
        if (token !== this.playToken) return;
        if (this.currentVoice === inst) {
          inst.destroy();
          this.currentVoice = null;
        }
        this.playNextInQueue(token);
      });
      inst.play({ volume: AUDIO_CONFIG.voiceVolume });
      return;
    }

    this.restoreBgmVolume();
    const done = this.onQueueDone;
    this.onQueueDone = undefined;
    done?.();
  }
}
