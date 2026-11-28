import type { CountQuestion } from '../types';

export type Rng = () => number;

/** Mulberry32 确定性伪随机数生成器，用于纯函数出题与布局测试复现。 */
export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomInt(min: number, max: number, rng: Rng): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const LEVEL_RULES: Record<number, { min: number; max: number; layout: CountQuestion['layout'] }> = {
  1: { min: 1, max: 5, layout: 'row' },
  2: { min: 3, max: 10, layout: 'row' },
  3: { min: 3, max: 10, layout: 'scatter' },
  4: { min: 11, max: 20, layout: 'tenFrame' },
};

/** 纯函数出题器：根据级别与随机源生成“数一数”题目（3 个选项在 [1, 20] 内且互不相同）。 */
export function generateCountQuestion(
  level: number,
  itemIds: readonly string[],
  rng: Rng = Math.random,
): CountQuestion {
  if (itemIds.length === 0) {
    throw new Error('generateCountQuestion requires at least one itemId');
  }

  const clampedLevel = Math.min(4, Math.max(1, Math.floor(level)));
  const rule = LEVEL_RULES[clampedLevel];
  const total = randomInt(rule.min, rule.max, rng);
  const itemId = itemIds[Math.floor(rng() * itemIds.length)];

  const candidates = [total - 2, total - 1, total + 1, total + 2].filter(
    (n) => n >= 1 && n <= 20 && n !== total,
  );
  const distractors = shuffle(candidates, rng).slice(0, 2);
  const options = shuffle([total, ...distractors], rng);

  return {
    game: 'count',
    level: clampedLevel,
    itemId,
    total,
    layout: rule.layout,
    options,
  };
}
