import { MAX_REPEAT_FROM_LAST_ROUND, QUESTIONS_PER_ROUND } from '../../config';
import type { ArithQuestion } from '../types';

export type Rng = () => number;

export interface ArithPair {
  op: 'add' | 'sub';
  a: number;
  b: number;
  answer: number;
}

/** Mulberry32 确定性伪随机数生成器。 */
export function createSeededRng(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: readonly T[], rng: Rng): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const LEVEL_META: Record<
  number,
  { visual: ArithQuestion['visual']; hint: ArithQuestion['hint'] }
> = {
  1: { visual: 'pictures', hint: 'countOn' },
  2: { visual: 'pictures', hint: 'countLeft' },
  3: { visual: 'pictures', hint: 'countOn' }, // L3 混合：hint 按运算符取值，见 generateArithQuestion
  4: { visual: 'tenFrame', hint: 'tenFrame' },
  5: { visual: 'equationOnly', hint: 'tenFrame' },
  6: { visual: 'equationOnly', hint: 'makeTen' },
  7: { visual: 'equationOnly', hint: 'breakTen' },
};

/** L3 加减混合：加法用接着数，减法用数剩下的。 */
const MIXED_HINT: Record<ArithPair['op'], ArithQuestion['hint']> = {
  add: 'countOn',
  sub: 'countLeft',
};

/** 枚举指定级别（L1~L7）允许出现的全部算式组合。 */
export function enumerateArithPairs(level: number): {
  add: ArithPair[];
  sub: ArithPair[];
} {
  const lvl = Math.min(7, Math.max(1, Math.floor(level)));
  const add: ArithPair[] = [];
  const sub: ArithPair[] = [];

  if (lvl === 1) {
    for (let a = 1; a <= 4; a++) {
      for (let b = 1; a + b <= 5; b++) {
        add.push({ op: 'add', a, b, answer: a + b });
      }
    }
  } else if (lvl === 2) {
    // v2.1：5 以内减法，2 ≤ a ≤ 5，1 ≤ b < a
    for (let a = 2; a <= 5; a++) {
      for (let b = 1; b < a; b++) {
        sub.push({ op: 'sub', a, b, answer: a - b });
      }
    }
  } else if (lvl === 3) {
    // v2.1：10 以内加减混合，各占一半
    // 加：a, b ≥ 1，a + b ≤ 10；减：2 ≤ a ≤ 10，1 ≤ b < a
    for (let a = 1; a <= 9; a++) {
      for (let b = 1; a + b <= 10; b++) {
        add.push({ op: 'add', a, b, answer: a + b });
      }
    }
    for (let a = 2; a <= 10; a++) {
      for (let b = 1; b < a; b++) {
        sub.push({ op: 'sub', a, b, answer: a - b });
      }
    }
  } else if (lvl === 4) {
    for (let n = 1; n <= 9; n++) {
      add.push({ op: 'add', a: 10, b: n, answer: 10 + n });
      sub.push({ op: 'sub', a: 10 + n, b: n, answer: 10 });
    }
  } else if (lvl === 5) {
    for (let a = 11; a <= 18; a++) {
      const ones = a % 10;
      for (let b = 1; b <= 9 - ones; b++) {
        add.push({ op: 'add', a, b, answer: a + b });
      }
    }
    for (let a = 11; a <= 19; a++) {
      const ones = a % 10;
      for (let b = 1; b <= ones; b++) {
        sub.push({ op: 'sub', a, b, answer: a - b });
      }
    }
  } else if (lvl === 6) {
    for (let a = 2; a <= 9; a++) {
      for (let b = 2; b <= 9; b++) {
        if (a + b >= 11 && a + b <= 18) {
          add.push({ op: 'add', a, b, answer: a + b });
        }
      }
    }
  } else {
    for (let a = 11; a <= 18; a++) {
      const ones = a % 10;
      for (let b = 2; b <= 9; b++) {
        if (b > ones) {
          sub.push({ op: 'sub', a, b, answer: a - b });
        }
      }
    }
  }

  return { add, sub };
}

function clampLevel(level: number): number {
  return Math.min(7, Math.max(1, Math.floor(level)));
}

/** 把一组算式包装成完整题目：按 §4.1.1 选项规则生成 3 个选项并打乱。 */
function buildQuestion(level: number, pair: ArithPair, itemId: string, rng: Rng): ArithQuestion {
  const meta = LEVEL_META[level];
  const wrongOpValue = pair.op === 'add' ? Math.abs(pair.a - pair.b) : pair.a + pair.b;
  const rawCandidates = [
    pair.answer - 2,
    pair.answer - 1,
    pair.answer + 1,
    pair.answer + 2,
    wrongOpValue,
  ];
  const validCandidates = Array.from(
    new Set(rawCandidates.filter((n) => n >= 1 && n <= 20 && n !== pair.answer)),
  );
  const distractors = shuffle(validCandidates, rng).slice(0, 2);
  const options = shuffle([pair.answer, ...distractors], rng);

  return {
    game: 'arith',
    level,
    op: pair.op,
    a: pair.a,
    b: pair.b,
    answer: pair.answer,
    itemId,
    visual: meta.visual,
    hint: level === 3 ? MIXED_HINT[pair.op] : meta.hint,
    options,
  };
}

/** 题目签名，如 "add:3:2"。a、b、运算都相同算同一道题。 */
export function arithSignature(q: { op: ArithPair['op']; a: number; b: number }): string {
  return `${q.op}:${q.a}:${q.b}`;
}

function pickRandom<T>(arr: readonly T[], rng: Rng): T {
  return arr[Math.floor(rng() * arr.length)];
}

/** 纯函数出题器（单题）：根据级别（L1~L7）、可用物件列表和随机源生成一道加减法题目。 */
export function generateArithQuestion(
  level: number,
  itemIds: readonly string[],
  rng: Rng = Math.random,
): ArithQuestion {
  if (itemIds.length === 0) {
    throw new Error('generateArithQuestion requires at least one itemId');
  }
  const lvl = clampLevel(level);
  const { add, sub } = enumerateArithPairs(lvl);
  let pool: ArithPair[];
  if (add.length > 0 && sub.length > 0) {
    pool = rng() < 0.5 ? add : sub;
  } else {
    pool = add.length > 0 ? add : sub;
  }
  const pair = pickRandom(pool, rng);
  const itemId = pickRandom(itemIds, rng);
  return buildQuestion(lvl, pair, itemId, rng);
}

export interface PreviousArithRound {
  /** 上一关全部题目的签名（Progress.lastRound.arith）。 */
  signatures?: readonly string[];
  /** 上一关答错过的题目签名（Progress.missedLastRound.arith）。 */
  missed?: readonly string[];
}

/**
 * §4.1.1（v2.2）一次生成一关 5 道题，纯函数：
 * - 同一关内算式互不相同；
 * - 和上一关最多 MAX_REPEAT_FROM_LAST_ROUND 道相同；
 * - 错题再出：上一关答错过的题如果属于本级别，本关第 2~4 题里放 1 道同运算、数字不同的题；
 * - 相邻两题尽量换不同的物件。
 */
export function generateArithRound(
  level: number,
  itemIds: readonly string[],
  rng: Rng = Math.random,
  previousRound?: PreviousArithRound,
  count = QUESTIONS_PER_ROUND,
): ArithQuestion[] {
  if (itemIds.length === 0) {
    throw new Error('generateArithRound requires at least one itemId');
  }
  const lvl = clampLevel(level);
  const pools = enumerateArithPairs(lvl);
  const previous = new Set(previousRound?.signatures ?? []);
  const used = new Set<string>();
  let repeatCount = 0;

  const opsWithPairs = (['add', 'sub'] as const).filter((op) => pools[op].length > 0);

  const candidatesFor = (op: ArithPair['op'], exclude?: string): ArithPair[] => {
    const all = pools[op].filter((p) => {
      const sig = arithSignature(p);
      return !used.has(sig) && sig !== exclude;
    });
    if (repeatCount < MAX_REPEAT_FROM_LAST_ROUND) return all;
    const fresh = all.filter((p) => !previous.has(arithSignature(p)));
    return fresh.length > 0 ? fresh : all;
  };

  // 错题再出：只考虑本级别题库里有的错题
  let retrySlot = -1;
  let retryOp: ArithPair['op'] | undefined;
  let retryExclude: string | undefined;
  const missedInLevel = (previousRound?.missed ?? []).filter((sig) =>
    opsWithPairs.some((op) => pools[op].some((p) => arithSignature(p) === sig)),
  );
  if (missedInLevel.length > 0 && count >= 4) {
    const sig = pickRandom(missedInLevel, rng);
    const op = sig.startsWith('add:') ? 'add' : 'sub';
    if (pools[op].some((p) => arithSignature(p) !== sig)) {
      retrySlot = 1 + Math.floor(rng() * 3); // 第 2~4 题（下标 1~3）
      retryOp = op;
      retryExclude = sig;
    }
  }

  const pairs: ArithPair[] = new Array(count);
  const take = (idx: number, pair: ArithPair) => {
    const sig = arithSignature(pair);
    used.add(sig);
    if (previous.has(sig)) repeatCount += 1;
    pairs[idx] = pair;
  };

  // 先放错题再出的那一道，保证它一定有位置
  if (retrySlot >= 0 && retryOp) {
    take(retrySlot, pickRandom(candidatesFor(retryOp, retryExclude), rng));
  }

  for (let i = 0; i < count; i++) {
    if (pairs[i]) continue;
    let op: ArithPair['op'] =
      opsWithPairs.length > 1 ? (rng() < 0.5 ? 'add' : 'sub') : opsWithPairs[0];
    let candidates = candidatesFor(op);
    if (candidates.length === 0 && opsWithPairs.length > 1) {
      op = op === 'add' ? 'sub' : 'add';
      candidates = candidatesFor(op);
    }
    if (candidates.length === 0) {
      throw new Error(`generateArithRound: level ${lvl} has too few distinct questions`);
    }
    take(i, pickRandom(candidates, rng));
  }

  let prevItem: string | undefined;
  return pairs.map((pair) => {
    const choices = itemIds.length > 1 ? itemIds.filter((id) => id !== prevItem) : itemIds;
    const itemId = pickRandom(choices, rng);
    prevItem = itemId;
    return buildQuestion(lvl, pair, itemId, rng);
  });
}
