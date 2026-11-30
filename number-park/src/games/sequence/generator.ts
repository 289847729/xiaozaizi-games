import { MAX_REPEAT_FROM_LAST_ROUND, QUESTIONS_PER_ROUND } from '../../config';
import type { Rng } from '../arith/generator';
import type { SequenceQuestion } from '../types';

export const STONE_COUNT = 5;

/** 一道接龙题的“骨架”：从 start 开始、步长 step 的 5 个数，第 gap 个空着。 */
export interface SequenceShape {
  start: number;
  step: 1 | 10;
  gap: number;
}

/** 题目签名：第一块石头的数 + 空位位置。 */
export function sequenceSignature(q: Pick<SequenceQuestion, 'stones' | 'answer'>): string {
  const gap = q.stones.indexOf(null);
  const step = gap === 0 ? (q.stones[2] as number) - (q.stones[1] as number) : q.answer - (q.stones[gap - 1] as number);
  return `${q.answer - gap * step}:${gap}`;
}

/** §4.3 各级别允许出现的全部题目骨架。 */
export function enumerateSequenceShapes(level: number): SequenceShape[] {
  const lvl = Math.min(6, Math.max(1, Math.floor(level)));
  const out: SequenceShape[] = [];
  const push = (start: number, gap: number, step: 1 | 10 = 1) => out.push({ start, step, gap });
  if (lvl === 1) {
    // v2.6：空位在中间（第 2~4 块），前后都有数可以看
    for (let s = 1; s <= 6; s++) for (let g = 1; g <= 3; g++) push(s, g);
  } else if (lvl === 2) {
    // v2.6：空位任意，包括第一块（要倒着想“前一个数”）和最后一块
    for (let s = 1; s <= 6; s++) for (let g = 0; g < STONE_COUNT; g++) push(s, g);
  } else if (lvl === 3) {
    for (let s = 1; s <= 16; s++) for (let g = 0; g < STONE_COUNT; g++) push(s, g);
  } else if (lvl === 4) {
    // 21~100 不跨十：5 个数在同一个十里，个位 1~9
    for (let t = 2; t <= 9; t++) for (let o = 1; o <= 5; o++) for (let g = 0; g < STONE_COUNT; g++) push(t * 10 + o, g);
  } else if (lvl === 5) {
    // 21~100 必跨十：空位就是整十数 m，前面至少有一个 x9
    for (let m = 30; m <= 100; m += 10) {
      for (let g = 1; g < STONE_COUNT; g++) {
        const start = m - g;
        if (start >= 21 && start + STONE_COUNT - 1 <= 100) push(start, g);
      }
    }
  } else {
    // 整十数：10 20 30 40 50 …
    for (let k = 1; k <= 6; k++) for (let g = 0; g < STONE_COUNT; g++) push(k * 10, g, 10);
  }
  return out;
}

function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** §4.3 选项规则：L1~L5 取 ±1 和个位十位对调；L6 取 ±10 和 ±1。范围 [1, 100]，三个数互不相同。 */
export function sequenceDistractors(answer: number, level: number): number[] {
  const inRange = (n: number) => n >= 1 && n <= 100 && n !== answer;
  const cands = new Set<number>();
  if (level >= 6) {
    for (const d of [-10, 10, -1, 1]) if (inRange(answer + d)) cands.add(answer + d);
  } else {
    for (const d of [-1, 1]) if (inRange(answer + d)) cands.add(answer + d);
    const tens = Math.floor(answer / 10);
    const ones = answer % 10;
    if (answer >= 10 && answer < 100 && ones !== 0 && ones !== tens) cands.add(ones * 10 + tens);
    for (const d of [-2, 2]) if (cands.size < 2 && inRange(answer + d)) cands.add(answer + d);
  }
  return [...cands];
}

function toQuestion(level: number, shape: SequenceShape, rng: Rng): SequenceQuestion {
  const lvl = Math.min(6, Math.max(1, Math.floor(level)));
  const values = Array.from({ length: STONE_COUNT }, (_, i) => shape.start + i * shape.step);
  const answer = values[shape.gap];
  const distractors = shuffle(sequenceDistractors(answer, lvl), rng).slice(0, 2);
  return {
    game: 'sequence',
    level: lvl,
    stones: values.map((v, i) => (i === shape.gap ? null : v)),
    answer,
    options: shuffle([answer, ...distractors], rng),
  };
}

/**
 * 一次生成一关 5 道题（纯函数）：一关内不重复，和上一关最多重复 2 道。
 * 某级别题目太少凑不满时，再从上一关的题里补（仍然一关内不重复）。
 */
export function generateSequenceRound(level: number, rng: Rng, previousSignatures: readonly string[] = []): SequenceQuestion[] {
  const prev = new Set(previousSignatures);
  const sig = (shape: SequenceShape) => `${shape.start}:${shape.gap}`;
  const shapes = shuffle(enumerateSequenceShapes(level), rng);
  const picked: SequenceShape[] = [];
  let repeats = 0;
  for (const shape of shapes) {
    if (picked.length >= QUESTIONS_PER_ROUND) break;
    if (prev.has(sig(shape))) {
      if (repeats >= MAX_REPEAT_FROM_LAST_ROUND) continue;
      repeats += 1;
    }
    picked.push(shape);
  }
  for (const shape of shapes) {
    if (picked.length >= QUESTIONS_PER_ROUND) break;
    if (!picked.includes(shape)) picked.push(shape);
  }
  return shuffle(picked, rng).map((shape) => toQuestion(level, shape, rng));
}
