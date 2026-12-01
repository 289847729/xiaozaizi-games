import type Phaser from 'phaser';
import type { ThemeEffectsId } from '../themes/types';
import { createAnimalsEffects } from './animals';
import { createCommonEffects } from './common';
import { createDinosaursEffects } from './dinosaurs';
import { createSpaceEffects } from './space';
import { createUltramanEffects } from './ultraman';
import { createVehiclesEffects } from './vehicles';
import {
  EFFECT_LOG_REGISTRY_KEY,
  type EffectContext,
  type EffectLogEntry,
  type ThemeEffectName,
  type ThemeEffects,
} from './types';

/** §8.5.3：M3.3 实现小动物，M6 实现其余 4 个主题；未实现的主题回退到 common。 */
const IMPLEMENTED: Partial<Record<ThemeEffectsId, (ctx: EffectContext) => ThemeEffects>> = {
  animals: createAnimalsEffects,
  dinosaurs: createDinosaursEffects,
  vehicles: createVehiclesEffects,
  space: createSpaceEffects,
  ultraman: createUltramanEffects,
};

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function recordDuration(scene: Phaser.Scene, entry: EffectLogEntry): void {
  const registry = scene.game.registry;
  const log = (registry.get(EFFECT_LOG_REGISTRY_KEY) as EffectLogEntry[] | undefined) ?? [];
  log.push(entry);
  if (log.length > 100) log.shift();
  registry.set(EFFECT_LOG_REGISTRY_KEY, log);
}

/** 按主题的 effects 配置取特效实现，并记录每次特效的实际时长。 */
export function createThemeEffects(ctx: EffectContext): ThemeEffects {
  const effectsId = IMPLEMENTED[ctx.theme.effects] ? ctx.theme.effects : 'common';
  const impl = (IMPLEMENTED[ctx.theme.effects] ?? createCommonEffects)(ctx);

  const timed = <A extends unknown[]>(name: ThemeEffectName, run: (scene: Phaser.Scene, ...args: A) => Promise<void>) =>
    async (scene: Phaser.Scene, ...args: A): Promise<void> => {
      // 用全局游戏循环时钟：scene.time.now 在 create() 里还是上一次运行时的旧值
      const gameStart = scene.game.loop.time;
      const realStart = now();
      // 特效代码出错时只记录，不让异常卡住下一题
      let failed = false;
      await run(scene, ...args).catch((err: unknown) => {
        failed = true;
        console.error(`[effects] ${effectsId}.${name} 出错`, err);
      });
      recordDuration(scene, {
        effects: effectsId,
        name,
        gameMs: Math.round(scene.game.loop.time - gameStart),
        realMs: Math.round(now() - realStart),
        ...(failed ? { failed } : {}),
      });
    };

  return {
    correct: timed('correct', (scene, x: number, y: number) => impl.correct(scene, x, y)),
    combo: timed('combo', (scene) => impl.combo(scene)),
    perfect: timed('perfect', (scene) => impl.perfect(scene)),
    finished: timed('finished', (scene) => impl.finished(scene)),
  };
}

export type { ThemeEffects, EffectContext } from './types';
export { EFFECT_LIMITS_MS, EFFECT_LOG_REGISTRY_KEY } from './types';
