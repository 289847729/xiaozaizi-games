import { DIFFICULTY_CONFIG } from '../config';
import type { GameId } from '../games/types';
import type { GameProgress, ProgressStore } from './ProgressStore';

export interface DifficultyAnswerResult {
  level: number;
  demoted: boolean;
  pendingLevelUp: boolean;
}

export interface RoundStartResult {
  leveledUp: boolean;
  level: number;
}

/** 根据连胜/连错调整难度：局中不升级（留待下一局开始），连错2题局中立即降级。 */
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
    return Math.min(Math.max(1, gp.level), this.getMaxLevel(game));
  }

  recordAnswer(
    game: GameId,
    firstTry: boolean,
    options?: { usedHint?: boolean },
  ): DifficultyAnswerResult {
    const maxLevel = this.getMaxLevel(game);
    const current = this.store.getGameProgress(game);
    const levelBefore = Math.min(Math.max(1, current.level), maxLevel);

    const countedAsFirstTry = firstTry && !options?.usedHint;
    this.store.recordAnswer(game, levelBefore, countedAsFirstTry);

    const next: GameProgress = this.store.getGameProgress(game);
    next.level = levelBefore;
    let demoted = false;

    if (options?.usedHint) {
      // §5.2：主动点小灯泡后答对，不算“一次就对”（streakRight 清零），也不计入 streakWrong
      next.streakRight = 0;
    } else if (firstTry) {
      next.streakWrong = 0;
      if (next.level < maxLevel) {
        next.streakRight = Math.min(DIFFICULTY_CONFIG.streakToLevelUp, next.streakRight + 1);
      } else {
        next.streakRight = 0;
      }
    } else {
      next.streakRight = 0;
      next.streakWrong += 1;
      if (next.streakWrong >= DIFFICULTY_CONFIG.streakToLevelDown) {
        next.streakWrong = 0;
        if (next.level > 1) {
          next.level -= 1;
          demoted = true;
        }
      }
    }

    this.store.updateGameProgress(game, {
      level: next.level,
      streakRight: next.streakRight,
      streakWrong: next.streakWrong,
    });

    return {
      level: next.level,
      demoted,
      pendingLevelUp: next.level < maxLevel && next.streakRight >= DIFFICULTY_CONFIG.streakToLevelUp,
    };
  }

  onRoundStart(game: GameId): RoundStartResult {
    const maxLevel = this.getMaxLevel(game);
    const gp = this.store.getGameProgress(game);
    const clampedLevel = Math.min(Math.max(1, gp.level), maxLevel);

    if (gp.streakRight >= DIFFICULTY_CONFIG.streakToLevelUp && clampedLevel < maxLevel) {
      const nextLevel = clampedLevel + 1;
      this.store.updateGameProgress(game, {
        level: nextLevel,
        streakRight: 0,
        streakWrong: 0,
      });
      return { leveledUp: true, level: nextLevel };
    }

    if (clampedLevel !== gp.level) {
      this.store.updateGameProgress(game, { level: clampedLevel });
    }

    return { leveledUp: false, level: clampedLevel };
  }
}
