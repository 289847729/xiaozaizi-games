import type Phaser from 'phaser';
import type { ThemeConfig } from '../themes/types';

/** §8.5.1：每个主题实现同一组庆祝特效。 */
export interface ThemeEffects {
  /** 一次答对，≤ 1.5 秒。 */
  correct(scene: Phaser.Scene, x: number, y: number): Promise<void>;
  /** 本关前 3 题都一次答对，≤ 2.5 秒。 */
  combo(scene: Phaser.Scene): Promise<void>;
  /** 奖励页，5 颗金星，≤ 4 秒。 */
  perfect(scene: Phaser.Scene): Promise<void>;
  /** 奖励页，有灰星，≤ 2 秒，比 perfect 简单明显。 */
  finished(scene: Phaser.Scene): Promise<void>;
}

export type ThemeEffectName = keyof ThemeEffects;

/** 特效需要的场景上下文：主题、主角图片、本关用到的物件。 */
export interface EffectContext {
  theme: ThemeConfig;
  mascot?: Phaser.GameObjects.Image;
  /** 本关用到的物件 id（小动物“蹦出来”用）。 */
  getRoundItemIds?: () => string[];
}

/** §8.5.1 各特效的时长上限（毫秒）。 */
export const EFFECT_LIMITS_MS: Record<ThemeEffectName, number> = {
  correct: 1500,
  combo: 2500,
  perfect: 4000,
  finished: 2000,
};

/** 每次特效实际耗时的记录（写进 game.registry，试玩测试和阶段报告用）。 */
export interface EffectLogEntry {
  effects: string;
  name: ThemeEffectName;
  /** 游戏时钟下的耗时。 */
  gameMs: number;
  /** 真实时间下的耗时。 */
  realMs: number;
  /** 特效代码抛了异常。 */
  failed?: boolean;
}

export const EFFECT_LOG_REGISTRY_KEY = 'effectLog';
