import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../src/games/arith/generator';
import {
  compareAnswer,
  compareAnswerKey,
  compareL4Pool,
  compareSignature,
  enumerateComparePairs,
  generateCompareRound,
} from '../src/games/compare/generator';

describe('比一比出题器（§4.2 v2.5）', () => {
  it('各级别差值、范围、问法、点辅助符合分级表（各 1000 关）', () => {
    for (const level of [1, 2, 3, 4]) {
      const rng = createSeededRng(level * 97);
      for (let r = 0; r < 1000; r++) {
        for (const q of generateCompareRound(level, rng)) {
          const diff = Math.abs(q.left - q.right);
          expect(q.left).not.toBe(q.right);
          if (level === 1) {
            expect(Math.max(q.left, q.right)).toBeLessThanOrEqual(10);
            expect(diff).toBeGreaterThanOrEqual(2);
            expect(q.ask).toBe('bigger');
          } else if (level <= 3) {
            expect(Math.max(q.left, q.right)).toBeLessThanOrEqual(20);
            expect(diff).toBeGreaterThanOrEqual(1);
          } else {
            expect(Math.max(q.left, q.right)).toBeLessThanOrEqual(100);
          }
          expect(q.showDots).toBe(level <= 2);
          expect(Math.min(q.left, q.right)).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  it('L2~L4 大小两种问法都会出现，左右位置都会出现', () => {
    for (const level of [2, 3, 4]) {
      const qs = Array.from({ length: 200 }, (_, i) => generateCompareRound(level, createSeededRng(i + 1))).flat();
      expect(new Set(qs.map((q) => q.ask)).size).toBe(2);
      expect(qs.some((q) => q.left > q.right)).toBe(true);
      expect(qs.some((q) => q.left < q.right)).toBe(true);
    }
  });

  it('一关 5 题互不重复（左右对调算同一题），和上一关最多重复 2 道', () => {
    for (const level of [1, 2, 3, 4]) {
      const rng = createSeededRng(level);
      let prev: string[] = [];
      for (let r = 0; r < 1000; r++) {
        const sigs = generateCompareRound(level, rng, prev).map(compareSignature);
        expect(sigs).toHaveLength(5);
        expect(new Set(sigs).size).toBe(5);
        expect(sigs.filter((s) => prev.includes(s)).length).toBeLessThanOrEqual(2);
        prev = sigs;
      }
    }
  });

  it('L4 题库约 120 组，包含对调、同十位、个位反过来三类，没有重复', () => {
    const pool = compareL4Pool();
    const sigs = pool.map((p) => `${p.small}:${p.big}`);
    expect(new Set(sigs).size).toBe(pool.length);
    expect(pool.length).toBeGreaterThanOrEqual(110);
    expect(pool.length).toBeLessThanOrEqual(130);
    expect(sigs).toContain('34:43');
    expect(sigs).toContain('44:48');
    expect(sigs).toContain('29:41');
    expect(enumerateComparePairs(4)).toEqual(pool);
  });

  it('答案和答对语音：问大取大，问小取小', () => {
    expect(compareAnswer({ left: 8, right: 5, ask: 'bigger' })).toBe(8);
    expect(compareAnswerKey({ left: 8, right: 5, ask: 'bigger' })).toBe('cmp.8.5');
    expect(compareAnswer({ left: 8, right: 5, ask: 'smaller' })).toBe(5);
    expect(compareAnswerKey({ left: 8, right: 5, ask: 'smaller' })).toBe('cmp.5.8');
  });
});
