import { MAX_REPEAT_FROM_LAST_ROUND, QUESTIONS_PER_ROUND } from '../../config';
import type { Rng } from '../arith/generator';
import type { CompareQuestion } from '../types';

/** 一组要比的两个数（不分左右，small < big）。 */
export interface ComparePair {
  small: number;
  big: number;
}

/** 题目签名：两个数从小到大，左右对调算同一题。 */
export function compareSignature(q: Pick<CompareQuestion, 'left' | 'right'>): string {
  return `${Math.min(q.left, q.right)}:${Math.max(q.left, q.right)}`;
}

/** 正确答案：问大取大的，问小取小的。 */
export function compareAnswer(q: Pick<CompareQuestion, 'left' | 'right' | 'ask'>): number {
  return q.ask === 'bigger' ? Math.max(q.left, q.right) : Math.min(q.left, q.right);
}

/** 答对语音：`cmp.{选中}.{另一个}`。 */
export function compareAnswerKey(q: Pick<CompareQuestion, 'left' | 'right' | 'ask'>): string {
  const chosen = compareAnswer(q);
  const other = chosen === q.left ? q.right : q.left;
  return `cmp.${chosen}.${other}`;
}

function pairsInRange(max: number, minDiff: number): ComparePair[] {
  const out: ComparePair[] = [];
  for (let small = 1; small <= max; small++) {
    for (let big = small + minDiff; big <= max; big++) out.push({ small, big });
  }
  return out;
}

/**
 * §4.2（v2.5）L4 固定题库：
 * - 十位个位对调（34 和 43），36 组；
 * - 十位相同只比个位，每个十位 5 组，40 组；
 * - 十位不同但个位反过来（29 和 41、28 和 42），36 组；
 * - 一位数比两位数，8 组。
 */
export function compareL4Pool(): ComparePair[] {
  const seen = new Set<string>();
  const out: ComparePair[] = [];
  const push = (x: number, y: number) => {
    const small = Math.min(x, y);
    const big = Math.max(x, y);
    const key = `${small}:${big}`;
    if (small === big || seen.has(key)) return;
    seen.add(key);
    out.push({ small, big });
  };
  for (let x = 1; x <= 9; x++) {
    for (let y = x + 1; y <= 9; y++) push(x * 10 + y, y * 10 + x);
  }
  const onesPairs: Array<[number, number]> = [
    [1, 7],
    [2, 9],
    [3, 5],
    [4, 8],
    [0, 6],
  ];
  for (let t = 2; t <= 9; t++) {
    for (const [o1, o2] of onesPairs) push(t * 10 + o1, t * 10 + o2);
  }
  for (let t1 = 2; t1 <= 8; t1++) {
    for (let t2 = t1 + 1; t2 <= Math.min(9, t1 + 3); t2++) {
      push(t1 * 10 + 9, t2 * 10 + 1);
      push(t1 * 10 + 8, t2 * 10 + 2);
    }
  }
  for (const [x, y] of [
    [9, 21],
    [8, 35],
    [7, 52],
    [6, 14],
    [9, 90],
    [5, 50],
    [3, 30],
    [4, 40],
  ] as const) {
    push(x, y);
  }
  return out;
}

/** 某一级允许出现的全部两数组合。 */
export function enumerateComparePairs(level: number): ComparePair[] {
  const lvl = Math.min(4, Math.max(1, Math.floor(level)));
  if (lvl === 1) return pairsInRange(10, 2);
  if (lvl === 4) return compareL4Pool();
  return pairsInRange(20, 1);
}

function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toQuestion(level: number, pair: ComparePair, rng: Rng): CompareQuestion {
  const lvl = Math.min(4, Math.max(1, Math.floor(level)));
  const bigLeft = rng() < 0.5;
  return {
    game: 'compare',
    level: lvl,
    left: bigLeft ? pair.big : pair.small,
    right: bigLeft ? pair.small : pair.big,
    ask: lvl === 1 ? 'bigger' : rng() < 0.5 ? 'bigger' : 'smaller',
    showDots: lvl <= 2,
  };
}

/**
 * 一次生成一关 5 道题（纯函数）：一关内不重复（左右对调算同一题），和上一关最多重复 2 道。
 */
export function generateCompareRound(level: number, rng: Rng, previousSignatures: readonly string[] = []): CompareQuestion[] {
  const prev = new Set(previousSignatures);
  const pool = shuffle(enumerateComparePairs(level), rng);
  const picked: ComparePair[] = [];
  let repeats = 0;
  for (const pair of pool) {
    if (picked.length >= QUESTIONS_PER_ROUND) break;
    const sig = `${pair.small}:${pair.big}`;
    if (prev.has(sig)) {
      if (repeats >= MAX_REPEAT_FROM_LAST_ROUND) continue;
      repeats += 1;
    }
    picked.push(pair);
  }
  return picked.map((pair) => toQuestion(level, pair, rng));
}

/** 所有会出现的答对语音 key（每组两条：大的在前“x比y大”，小的在前“y比x小”）。 */
export function compareVoiceKeys(): string[] {
  const keys = new Set<string>();
  for (const level of [1, 2, 3, 4]) {
    for (const { small, big } of enumerateComparePairs(level)) {
      keys.add(`cmp.${big}.${small}`);
      keys.add(`cmp.${small}.${big}`);
    }
  }
  return [...keys];
}
