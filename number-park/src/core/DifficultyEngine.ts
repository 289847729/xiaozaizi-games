import { DIFFICULTY_CONFIG } from '../config';
import type { GameId } from '../games/types';
import type { ProgressStore } from './ProgressStore';

export interface RoundEndResult {
  /** 本关所在级别。 */
  level: number;
  /** 下一关的级别（已写入进度）。 */
  nextLevel: number;
  /** 5 颗金星。 */
  perfect: boolean;
  leveledUp: boolean;
  demoted: boolean;
}

/**
 * §5.2（v2.2）按整关升降级：一关中途不改变级别。
 * - 一关 5 题全部一次答对 → 下一关 N + 1（不超过最高关）；
 * - 一次答对 ≤ 2 道 → 下一次悄悄降一关（不低于第 1 关）；
 * - 其他情况留在本关。
 * streakRight / streakWrong 不再使用，保留在数据里不删。
 */
export class DifficultyEngine {
  private readonly store: ProgressStore;

  constructor(store: ProgressStore) {
    this.store = store;
  }

  getMaxLevel(game: GameId): number {
    return DIFFICULTY_CONFIG.maxLevels[game];
  }

  getLevel(game: GameId): number {
    const gp = this.store.getGameProgress(game);
    return this.clamp(game, gp.level);
  }

  /** 记一道题的结果（只更新统计，不改级别）。主动点小灯泡后答对不算一次答对。返回是否记为一次答对（金星）。 */
  recordAnswer(game: GameId, level: number, firstTry: boolean, options?: { usedHint?: boolean }): boolean {
    const countedAsFirstTry = firstTry && !options?.usedHint;
    this.store.recordAnswer(game, this.clamp(game, level), countedAsFirstTry);
    return countedAsFirstTry;
  }

  /** 一关结束时调用：按本关一次答对的题数决定下一关的级别，并写入进度。 */
  onRoundEnd(game: GameId, level: number, firstTryCount: number): RoundEndResult {
    const current = this.clamp(game, level);
    const maxLevel = this.getMaxLevel(game);
    const perfect = firstTryCount >= DIFFICULTY_CONFIG.levelUpFirstTry;
    let nextLevel = current;
    if (perfect) {
      nextLevel = Math.min(maxLevel, current + 1);
    } else if (firstTryCount <= DIFFICULTY_CONFIG.levelDownMaxFirstTry) {
      nextLevel = Math.max(1, current - 1);
    }
    this.store.updateGameProgress(game, { level: nextLevel });
    return {
      level: current,
      nextLevel,
      perfect,
      leveledUp: nextLevel > current,
      demoted: nextLevel < current,
    };
  }

  private clamp(game: GameId, level: number): number {
    return Math.min(Math.max(1, Math.floor(level)), this.getMaxLevel(game));
  }
}
