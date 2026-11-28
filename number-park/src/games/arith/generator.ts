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

/** 纯函数出题器：根据级别（L1~L7）、可用物件列表和随机源生成加减法题目。 */
export function generateArithQuestion(
  level: number,
  itemIds: readonly string[],
  rng: Rng = Math.random,
): ArithQuestion {
  if (itemIds.length === 0) {
    throw new Error('generateArithQuestion requires at least one itemId');
  }

  const clampedLevel = Math.min(7, Math.max(1, Math.floor(level)));
  const meta = LEVEL_META[clampedLevel];
  const { add, sub } = enumerateArithPairs(clampedLevel);

  let pool: ArithPair[];
  if (add.length > 0 && sub.length > 0) {
    pool = rng() < 0.5 ? add : sub;
  } else {
    pool = add.length > 0 ? add : sub;
  }

  const chosen = pool[Math.floor(rng() * pool.length)];
  const itemId = itemIds[Math.floor(rng() * itemIds.length)];

  const wrongOpValue = chosen.op === 'add' ? Math.abs(chosen.a - chosen.b) : chosen.a + chosen.b;
  const rawCandidates = [
    chosen.answer - 2,
    chosen.answer - 1,
    chosen.answer + 1,
    chosen.answer + 2,
    wrongOpValue,
  ];
  const validCandidates = Array.from(
    new Set(rawCandidates.filter((n) => n >= 1 && n <= 20 && n !== chosen.answer)),
  );
  const distractors = shuffle(validCandidates, rng).slice(0, 2);
  const options = shuffle([chosen.answer, ...distractors], rng);

  return {
    game: 'arith',
    level: clampedLevel,
    op: chosen.op,
    a: chosen.a,
    b: chosen.b,
    answer: chosen.answer,
    itemId,
    visual: meta.visual,
    hint: clampedLevel === 3 ? MIXED_HINT[chosen.op] : meta.hint,
    options,
  };
}
