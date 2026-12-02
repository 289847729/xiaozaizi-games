import type Phaser from 'phaser';
import { SCENE_KEYS } from '../config';
import type { ProgressStore } from './ProgressStore';

/** §7 休息锁定时长：到时间后回到首页，锁 1 分钟。 */
export const REST_LOCK_MS = 60_000;

/**
 * §7 单次游玩时长提醒。从首页点“开始”起计时，只在孩子玩的时候算（首页、家长页不算）。
 * 到了家长设置的分钟数：停掉当前页面，回首页，首页锁定 1 分钟并说“我们休息一下眼睛吧”。
 * 用真实时间（Date.now）计时，和游戏帧率无关。
 */
export class PlayTimer {
  /** 本次开始玩的时间戳；0 = 没在计时。试玩测试会把它往前改来模拟玩了很久。 */
  public sessionStart = 0;
  private lastCheck = 0;

  constructor(
    private readonly game: Phaser.Game,
    private readonly store: ProgressStore,
    private readonly now: () => number = () => Date.now(),
  ) {
    game.events.on('step', () => this.check());
  }

  startSession(): void {
    this.sessionStart = this.now();
  }

  stopSession(): void {
    this.sessionStart = 0;
  }

  /** 剩余锁定毫秒数（没锁时为 0）。 */
  restRemainingMs(): number {
    return Math.max(0, this.store.getRestUntil() - this.now());
  }

  private check(): void {
    const t = this.now();
    if (t - this.lastCheck < 1000) return;
    this.lastCheck = t;
    const limitMin = this.store.getSettings().playLimitMin;
    if (!this.sessionStart || limitMin === 0) return;
    if (t - this.sessionStart < limitMin * 60_000) return;
    // 家长正在家长页里，不打断
    if (this.game.scene.isActive(SCENE_KEYS.PARENT)) return;
    this.stopSession();
    this.store.setRestUntil(t + REST_LOCK_MS);
    for (const s of this.game.scene.getScenes(true)) {
      if (s.scene.key !== SCENE_KEYS.BOOT && s.scene.key !== SCENE_KEYS.PRELOAD) s.scene.stop();
    }
    this.game.scene.start(SCENE_KEYS.START, { rest: true });
  }
}
