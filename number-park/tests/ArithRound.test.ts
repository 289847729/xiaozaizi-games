import { describe, expect, it } from 'vitest';
import { MAX_REPEAT_FROM_LAST_ROUND, QUESTIONS_PER_ROUND } from '../src/config';
import {
  arithSignature,
  createSeededRng,
  enumerateArithPairs,
  generateArithRound,
} from '../src/games/arith/generator';
import type { ArithQuestion } from '../src/games/types';
import { animalsTheme } from '../src/themes/animals';

const ANIMAL_IDS = animalsTheme.items.map((item) => item.id);
const ROUNDS = 1000;

function levelSignatures(level: number): Set<string> {
  const { add, sub } = enumerateArithPairs(level);
  return new Set([...add, ...sub].map(arithSignature));
}

describe('generateArithRound（§4.1.1 v2.2）', () => {
  it('同样的种子出同样的一关', () => {
    const a = generateArithRound(3, ANIMAL_IDS, createSeededRng(7));
    const b = generateArithRound(3, ANIMAL_IDS, createSeededRng(7));
    expect(a).toEqual(b);
  });

  it('L1~L7 各连续跑 1000 关：一关 5 题互不重复、都属于本级别、和上一关重复 ≤ 2 道、相邻两题物件不同', () => {
    for (let level = 1; level <= 7; level++) {
      const rng = createSeededRng(1000 + level);
      const allowed = levelSignatures(level);
      let previous: ArithQuestion[] | undefined;
      let maxRepeat = 0;
      for (let r = 0; r < ROUNDS; r++) {
        const round = generateArithRound(level, ANIMAL_IDS, rng, {
          signatures: previous?.map(arithSignature),
        });
        expect(round).toHaveLength(QUESTIONS_PER_ROUND);
        const sigs = round.map(arithSignature);
        expect(new Set(sigs).size, `L${level} round ${r} has duplicates: ${sigs}`).toBe(QUESTIONS_PER_ROUND);
        for (const q of round) {
          expect(q.level).toBe(level);
          expect(allowed.has(arithSignature(q))).toBe(true);
          expect(q.options).toHaveLength(3);
          expect(new Set(q.options).size).toBe(3);
          expect(q.options).toContain(q.answer);
        }
        for (let i = 1; i < round.length; i++) {
          expect(round[i].itemId).not.toBe(round[i - 1].itemId);
        }
        if (previous) {
          const prevSet = new Set(previous.map(arithSignature));
          const repeat = sigs.filter((s) => prevSet.has(s)).length;
          expect(repeat, `L${level} round ${r} repeats ${repeat}`).toBeLessThanOrEqual(MAX_REPEAT_FROM_LAST_ROUND);
          maxRepeat = Math.max(maxRepeat, repeat);
        }
        previous = round;
      }
      // 规则是“最多 2 道”，不是“一道都不能重复”
      expect(maxRepeat).toBeGreaterThan(0);
    }
  });

  it('L3、L4 一关内加减法大致各占一半（1000 关合计 40%~60%）', () => {
    for (const level of [3, 4]) {
      const rng = createSeededRng(77 + level);
      let add = 0;
      let total = 0;
      for (let r = 0; r < ROUNDS; r++) {
        for (const q of generateArithRound(level, ANIMAL_IDS, rng)) {
          total += 1;
          if (q.op === 'add') add += 1;
        }
      }
      expect(add / total).toBeGreaterThan(0.4);
      expect(add / total).toBeLessThan(0.6);
    }
  });

  it('错题再出：上一关答错的题，本关第 2~4 题里一定有 1 道同级别、同运算、数字不同的题（各级别 1000 关）', () => {
    for (let level = 1; level <= 7; level++) {
      const rng = createSeededRng(5000 + level);
      let previous = generateArithRound(level, ANIMAL_IDS, rng);
      for (let r = 0; r < ROUNDS; r++) {
        const missedQ = previous[Math.floor(rng() * previous.length)];
        const missed = arithSignature(missedQ);
        const round = generateArithRound(level, ANIMAL_IDS, rng, {
          signatures: previous.map(arithSignature),
          missed: [missed],
        });
        const middle = round.slice(1, 4);
        const hit = middle.some(
          (q) => q.level === level && q.op === missedQ.op && arithSignature(q) !== missed,
        );
        expect(hit, `L${level} round ${r}: no retry of ${missed} in slots 2~4`).toBe(true);
        expect(new Set(round.map(arithSignature)).size).toBe(QUESTIONS_PER_ROUND);
        const prevSet = new Set(previous.map(arithSignature));
        expect(round.filter((q) => prevSet.has(arithSignature(q))).length).toBeLessThanOrEqual(
          MAX_REPEAT_FROM_LAST_ROUND,
        );
        previous = round;
      }
    }
  });

  it('错题再出：错题不属于本级别（比如降级后）时不强行再出，也不报错', () => {
    const rng = createSeededRng(9);
    const round = generateArithRound(3, ANIMAL_IDS, rng, { missed: ['add:10:4'] });
    expect(round).toHaveLength(QUESTIONS_PER_ROUND);
    expect(round.every((q) => q.level === 3)).toBe(true);
  });
});
