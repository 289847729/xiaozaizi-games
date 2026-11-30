import { DIFFICULTY_CONFIG } from '../config';
import type { GameId } from '../games/types';
import type { ProgressStore } from './ProgressStore';

/** §3.1 关卡点的 5 种状态。 */
export type LevelNodeState = 'cleared' | 'unlocked' | 'current' | 'locked' | 'soon';

/** 按 §3.1 计算地图上第 n 关的状态（level = 已解锁的最高关，maxLevel = 已实现的最高关）。 */
export function levelNodeState(n: number, level: number, cleared: readonly number[], maxLevel: number): LevelNodeState {
  if (n > maxLevel) return 'soon';
  if (cleared.includes(n)) return 'cleared';
  if (n === level) return 'current';
  if (n < level) return 'unlocked';
  return 'locked';
}

export interface RoundEndResult {
  /** 本关关卡号。 */
  level: number;
  /** 5 颗金星，过关。 */
  perfect: boolean;
  /** 这是第一次过这一关（地图上要播过关动画）。 */
  newlyCleared: boolean;
  /** 这次过关解锁了下一关。 */
  unlockedNext: boolean;
}

/**
 * §5.2（v2.4）过关与解锁：按整关判定，一关中途不改变关卡，不再降级。
 * - 5 颗金星 = 过关：记入 cleared；如果是当前关（已解锁的最高关）且没到已实现的最高关，解锁下一关；
 * - 没过关：什么都不变，已过的关不会被收回。
 * streakRight / streakWrong 不再使用，保留在数据里不删。
 */
export class DifficultyEngine {
  private readonly store: ProgressStore;

  constructor(store: ProgressStore) {
    this.store = store;
  }

  /** 已实现的最高关。 */
  getMaxLevel(game: GameId): number {
    return DIFFICULTY_CONFIG.maxLevels[game];
  }

  /** 地图上画出的关卡总数。 */
  getTotalLevels(game: GameId): number {
    return DIFFICULTY_CONFIG.totalLevels[game];
  }

  /** 已解锁的最高关（当前关）。 */
  getLevel(game: GameId): number {
    const gp = this.store.getGameProgress(game);
    return this.clamp(game, gp.level);
  }

  getCleared(game: GameId): number[] {
    return this.store.getGameProgress(game).cleared;
  }

  /** 记一道题的结果（只更新统计，不改关卡）。主动点小灯泡后答对不算一次答对。返回是否记为一次答对（金星）。 */
  recordAnswer(game: GameId, level: number, firstTry: boolean, options?: { usedHint?: boolean }): boolean {
    const countedAsFirstTry = firstTry && !options?.usedHint;
    this.store.recordAnswer(game, this.clamp(game, level), countedAsFirstTry);
    return countedAsFirstTry;
  }

  /** 一关结束时调用：按本关一次答对的题数判断是否过关，并写入进度。 */
  onRoundEnd(game: GameId, level: number, firstTryCount: number): RoundEndResult {
    const current = this.clamp(game, level);
    const perfect = firstTryCount >= DIFFICULTY_CONFIG.clearFirstTry;
    if (!perfect) {
      return { level: current, perfect, newlyCleared: false, unlockedNext: false };
    }
    const newlyCleared = !this.getCleared(game).includes(current);
    this.store.markCleared(game, current);
    const unlockedNext = this.syncUnlock(game);
    return { level: current, perfect, newlyCleared, unlockedNext };
  }

  /**
   * 当前关已经过了、而且后面还有已实现的关时，解锁下一关。
   * 过关后调用；`maxLevels` 调高后进入地图时也调用（孩子已过了原来的最高关，自动解锁新的一关）。
   * 返回是否解锁了新的一关。
   */
  syncUnlock(game: GameId): boolean {
    const gp = this.store.getGameProgress(game);
    const level = this.clamp(game, gp.level);
    if (level < this.getMaxLevel(game) && gp.cleared.includes(level)) {
      this.store.setGameLevel(game, level + 1);
      return true;
    }
    return false;
  }

  private clamp(game: GameId, level: number): number {
    return Math.min(Math.max(1, Math.floor(level)), this.getMaxLevel(game));
  }
}
