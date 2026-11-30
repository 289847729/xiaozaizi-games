import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../src/games/arith/generator';
import { generateSequenceRound, sequenceDistractors, sequenceSignature } from '../src/games/sequence/generator';
import type { SequenceQuestion } from '../src/games/types';

const values = (q: SequenceQuestion) => q.stones.map((v) => v ?? q.answer);
const gapOf = (q: SequenceQuestion) => q.stones.indexOf(null);

describe('数字接龙出题器（§4.3 v2.5）', () => {
  it('各级别范围、空位、跨十规则符合分级表（各 1000 关）', () => {
    for (let level = 1; level <= 6; level++) {
      const rng = createSeededRng(level * 31);
      for (let r = 0; r < 1000; r++) {
        for (const q of generateSequenceRound(level, rng)) {
          const vs = values(q);
          const gap = gapOf(q);
          expect(q.stones).toHaveLength(5);
          expect(q.stones.filter((v) => v === null)).toHaveLength(1);
          const step = level === 6 ? 10 : 1;
          for (let i = 1; i < 5; i++) expect(vs[i] - vs[i - 1]).toBe(step);
          const tensOf = (n: number) => Math.floor(n / 10);
          if (level === 1) {
            expect(vs[4]).toBeLessThanOrEqual(10);
            expect(gap).toBe(4);
          } else if (level === 2) {
            expect(vs[4]).toBeLessThanOrEqual(10);
            expect(gap).toBeGreaterThanOrEqual(1);
            expect(gap).toBeLessThanOrEqual(3);
          } else if (level === 3) {
            expect(vs[0]).toBeGreaterThanOrEqual(1);
            expect(vs[4]).toBeLessThanOrEqual(20);
          } else if (level === 4) {
            expect(vs[0]).toBeGreaterThanOrEqual(21);
            expect(vs[4]).toBeLessThanOrEqual(99);
            expect(tensOf(vs[0])).toBe(tensOf(vs[4])); // 不跨十
            expect(vs.every((v) => v % 10 !== 0)).toBe(true);
          } else if (level === 5) {
            expect(vs[0]).toBeGreaterThanOrEqual(21);
            expect(vs[4]).toBeLessThanOrEqual(100);
            expect(q.answer % 10).toBe(0); // 空位就是整十数
            expect(gap).toBeGreaterThanOrEqual(1); // 前面有一个 x9，看得出跨十
            expect(vs[gap - 1] % 10).toBe(9);
          } else {
            expect(vs.every((v) => v % 10 === 0)).toBe(true);
            expect(vs[4]).toBeLessThanOrEqual(100);
          }
        }
      }
    }
  });

  it('选项：3 个互不相同，含正确答案，都在 [1, 100]；L6 干扰项是 ±10 或 ±1', () => {
    for (let level = 1; level <= 6; level++) {
      const rng = createSeededRng(level);
      for (let r = 0; r < 500; r++) {
        for (const q of generateSequenceRound(level, rng)) {
          expect(q.options).toHaveLength(3);
          expect(new Set(q.options).size).toBe(3);
          expect(q.options).toContain(q.answer);
          expect(q.options.every((o) => o >= 1 && o <= 100)).toBe(true);
          if (level === 6) {
            for (const o of q.options.filter((x) => x !== q.answer)) expect([10, 1]).toContain(Math.abs(o - q.answer));
          }
        }
      }
    }
  });

  it('L1~L5 干扰项包含十位个位对调（34 ↔ 43）', () => {
    expect(sequenceDistractors(34, 4)).toEqual(expect.arrayContaining([33, 35, 43]));
    expect(sequenceDistractors(30, 5)).toEqual([29, 31]); // 个位是 0 不对调
    expect(sequenceDistractors(1, 1)).toEqual([2, 3]); // 0 不在范围内，补 +2
  });

  it('一关 5 题互不重复，和上一关最多重复 2 道（L1 只有 6 种题时允许多重复，但仍满 5 题）', () => {
    for (let level = 1; level <= 6; level++) {
      const rng = createSeededRng(level + 100);
      let prev: string[] = [];
      for (let r = 0; r < 1000; r++) {
        const sigs = generateSequenceRound(level, rng, prev).map(sequenceSignature);
        expect(sigs).toHaveLength(5);
        expect(new Set(sigs).size).toBe(5);
        if (level > 1) expect(sigs.filter((s) => prev.includes(s)).length).toBeLessThanOrEqual(2);
        prev = sigs;
      }
    }
  });
});
