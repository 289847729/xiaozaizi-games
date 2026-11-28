import { describe, expect, it } from 'vitest';
import { createSeededRng, generateArithQuestion } from '../src/games/arith/generator';
import { animalsTheme } from '../src/themes/animals';

const ANIMAL_IDS = animalsTheme.items.map((item) => item.id);

describe('ArithGenerator', () => {
  it('L1~L7 各跑 1000 道随机题，数值范围、画面与示范类型、选项互异和位置分布均合法', () => {
    const rng = createSeededRng(20261128);

    for (let level = 1; level <= 7; level++) {
      const posCounts = [0, 0, 0];
      let addCount = 0;
      let subCount = 0;

      for (let i = 0; i < 1000; i++) {
        const q = generateArithQuestion(level, ANIMAL_IDS, rng);
        expect(q.game).toBe('arith');
        expect(q.level).toBe(level);
        expect(ANIMAL_IDS).toContain(q.itemId);
        expect(q.answer).toBeGreaterThanOrEqual(1);
        expect(q.answer).toBeLessThanOrEqual(20);

        if (q.op === 'add') {
          addCount += 1;
          expect(q.answer).toBe(q.a + q.b);
        } else {
          subCount += 1;
          expect(q.answer).toBe(q.a - q.b);
        }

        // 选项：3 个、互不相同、包含正确答案、全部在 [1, 20] 内
        expect(q.options).toHaveLength(3);
        expect(new Set(q.options).size).toBe(3);
        expect(q.options).toContain(q.answer);
        for (const opt of q.options) {
          expect(opt).toBeGreaterThanOrEqual(1);
          expect(opt).toBeLessThanOrEqual(20);
        }
        posCounts[q.options.indexOf(q.answer)] += 1;

        // 按 §4.1.1 与 §9.1 校验每一级专属规则
        if (level === 1) {
          expect(q.op).toBe('add');
          expect(q.a).toBeGreaterThanOrEqual(1);
          expect(q.b).toBeGreaterThanOrEqual(1);
          expect(q.a + q.b).toBeLessThanOrEqual(5);
          expect(q.visual).toBe('pictures');
          expect(q.hint).toBe('countOn');
        } else if (level === 2) {
          // v2.1：L2 = 5 以内减法，2 ≤ a ≤ 5，1 ≤ b < a
          expect(q.op).toBe('sub');
          expect(q.a).toBeGreaterThanOrEqual(2);
          expect(q.a).toBeLessThanOrEqual(5);
          expect(q.b).toBeGreaterThanOrEqual(1);
          expect(q.b).toBeLessThan(q.a);
          expect(q.visual).toBe('pictures');
          expect(q.hint).toBe('countLeft');
        } else if (level === 3) {
          // v2.1：L3 = 10 以内加减混合，各占一半；hint 按运算符取值
          expect(q.visual).toBe('pictures');
          if (q.op === 'add') {
            expect(q.a).toBeGreaterThanOrEqual(1);
            expect(q.b).toBeGreaterThanOrEqual(1);
            expect(q.a + q.b).toBeLessThanOrEqual(10);
            expect(q.hint).toBe('countOn');
          } else {
            expect(q.a).toBeGreaterThanOrEqual(2);
            expect(q.a).toBeLessThanOrEqual(10);
            expect(q.b).toBeGreaterThanOrEqual(1);
            expect(q.b).toBeLessThan(q.a);
            expect(q.hint).toBe('countLeft');
          }
        } else if (level === 4) {
          expect(q.visual).toBe('tenFrame');
          expect(q.hint).toBe('tenFrame');
          if (q.op === 'add') {
            expect(q.a).toBe(10);
            expect(q.b).toBeGreaterThanOrEqual(1);
            expect(q.b).toBeLessThanOrEqual(9);
          } else {
            expect(q.a).toBeGreaterThanOrEqual(11);
            expect(q.a).toBeLessThanOrEqual(19);
            expect(q.b).toBe(q.a - 10);
            expect(q.answer).toBe(10);
          }
        } else if (level === 5) {
          expect(q.visual).toBe('equationOnly');
          expect(q.hint).toBe('tenFrame');
          if (q.op === 'add') {
            expect(q.a).toBeGreaterThanOrEqual(11);
            expect(q.a).toBeLessThanOrEqual(18);
            expect(q.b).toBeGreaterThanOrEqual(1);
            expect((q.a % 10) + q.b).toBeLessThanOrEqual(9); // 不进位
          } else {
            expect(q.a).toBeGreaterThanOrEqual(11);
            expect(q.a).toBeLessThanOrEqual(19);
            expect(q.b).toBeGreaterThanOrEqual(1);
            expect(q.b).toBeLessThanOrEqual(q.a % 10); // 不退位
          }
        } else if (level === 6) {
          expect(q.op).toBe('add');
          expect(q.visual).toBe('equationOnly');
          expect(q.hint).toBe('makeTen');
          expect(q.a).toBeGreaterThanOrEqual(2);
          expect(q.a).toBeLessThanOrEqual(9);
          expect(q.b).toBeGreaterThanOrEqual(2);
          expect(q.b).toBeLessThanOrEqual(9);
          expect(q.a + q.b).toBeGreaterThanOrEqual(11);
          expect(q.a + q.b).toBeLessThanOrEqual(18);
        } else {
          expect(q.op).toBe('sub');
          expect(q.visual).toBe('equationOnly');
          expect(q.hint).toBe('breakTen');
          expect(q.a).toBeGreaterThanOrEqual(11);
          expect(q.a).toBeLessThanOrEqual(18);
          expect(q.b).toBeGreaterThanOrEqual(2);
          expect(q.b).toBeLessThanOrEqual(9);
          expect(q.b).toBeGreaterThan(q.a % 10); // 必退位
        }
      }

      // §9.1：正确答案在三个位置大致均匀分布（25%~42%）
      for (const cnt of posCounts) {
        const ratio = cnt / 1000;
        expect(ratio).toBeGreaterThanOrEqual(0.25);
        expect(ratio).toBeLessThanOrEqual(0.42);
      }

      // L3、L4 与 L5 加减各占一半
      if (level === 3 || level === 4 || level === 5) {
        expect(addCount / 1000).toBeGreaterThanOrEqual(0.42);
        expect(subCount / 1000).toBeGreaterThanOrEqual(0.42);
      }
    }
  });

  it('同一随机数种子下输出完全一致', () => {
    const a = generateArithQuestion(6, ANIMAL_IDS, createSeededRng(42));
    const b = generateArithQuestion(6, ANIMAL_IDS, createSeededRng(42));
    expect(a).toEqual(b);
  });
});
