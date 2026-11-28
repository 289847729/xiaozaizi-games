import { describe, expect, it } from 'vitest';
import { GAME_HEIGHT, GAME_WIDTH, MIN_HIT_SIZE, MIN_ITEM_GAP } from '../src/config';
import { createSeededRng, generateCountQuestion } from '../src/games/count/generator';
import { computeCountLayout } from '../src/games/count/layout';
import { animalsTheme } from '../src/themes/animals';
import rawManifest from '../tools/audio-manifest.json';

const ANIMAL_IDS = animalsTheme.items.map((item) => item.id);

describe('CountGenerator', () => {
  it('L1~L4 各跑 1000 题，范围、布局、选项数量与互异全部合法', () => {
    const levelRanges: Record<number, { min: number; max: number; layout: string }> = {
      1: { min: 1, max: 5, layout: 'row' },
      2: { min: 3, max: 10, layout: 'row' },
      3: { min: 3, max: 10, layout: 'scatter' },
      4: { min: 11, max: 20, layout: 'tenFrame' },
    };

    const rng = createSeededRng(20261128);
    for (const [lvlStr, rule] of Object.entries(levelRanges)) {
      const level = Number(lvlStr);
      for (let i = 0; i < 1000; i++) {
        const q = generateCountQuestion(level, ANIMAL_IDS, rng);
        expect(q.game).toBe('count');
        expect(q.level).toBe(level);
        expect(q.layout).toBe(rule.layout);
        expect(ANIMAL_IDS).toContain(q.itemId);
        expect(q.total).toBeGreaterThanOrEqual(rule.min);
        expect(q.total).toBeLessThanOrEqual(rule.max);

        expect(q.options).toHaveLength(3);
        expect(new Set(q.options).size).toBe(3);
        expect(q.options).toContain(q.total);
        for (const opt of q.options) {
          expect(opt).toBeGreaterThanOrEqual(1);
          expect(opt).toBeLessThanOrEqual(20);
          if (opt !== q.total) {
            expect(Math.abs(opt - q.total)).toBeLessThanOrEqual(2);
          }
        }
      }
    }
  });

  it('同一随机数种子下输出完全一致', () => {
    const a = generateCountQuestion(3, ANIMAL_IDS, createSeededRng(42));
    const b = generateCountQuestion(3, ANIMAL_IDS, createSeededRng(42));
    expect(a).toEqual(b);
  });
});

describe('CountLayout', () => {
  it('所有布局热区 ≥ 140×140、位于画布内且相邻物件净间距 ≥ 40px', () => {
    const rng = createSeededRng(999);
    const cases: Array<{ layout: 'row' | 'scatter' | 'tenFrame'; min: number; max: number }> = [
      { layout: 'row', min: 1, max: 10 },
      { layout: 'tenFrame', min: 11, max: 20 },
    ];

    for (const c of cases) {
      for (let total = c.min; total <= c.max; total++) {
        const res = computeCountLayout(c.layout, total, rng);
        expect(res.slots).toHaveLength(total);
        for (let i = 0; i < res.slots.length; i++) {
          const a = res.slots[i];
          expect(a.hitSize).toBeGreaterThanOrEqual(MIN_HIT_SIZE);
          expect(a.x - a.hitSize / 2).toBeGreaterThanOrEqual(0);
          expect(a.x + a.hitSize / 2).toBeLessThanOrEqual(GAME_WIDTH);
          expect(a.y - a.hitSize / 2).toBeGreaterThanOrEqual(0);
          expect(a.y + a.hitSize / 2).toBeLessThanOrEqual(GAME_HEIGHT);

          for (let j = i + 1; j < res.slots.length; j++) {
            const b = res.slots[j];
            const centerDist = Math.hypot(a.x - b.x, a.y - b.y);
            const edgeGap = centerDist - (a.hitSize + b.hitSize) / 2;
            expect(edgeGap).toBeGreaterThanOrEqual(MIN_ITEM_GAP);
          }
        }
      }
    }

    // L3 随机散开连续测 100 组
    for (let run = 0; run < 100; run++) {
      const total = 3 + (run % 8);
      const res = computeCountLayout('scatter', total, rng);
      expect(res.slots).toHaveLength(total);
      for (let i = 0; i < res.slots.length; i++) {
        const a = res.slots[i];
        expect(a.hitSize).toBeGreaterThanOrEqual(MIN_HIT_SIZE);
        for (let j = i + 1; j < res.slots.length; j++) {
          const b = res.slots[j];
          const centerDist = Math.hypot(a.x - b.x, a.y - b.y);
          const edgeGap = centerDist - (a.hitSize + b.hitSize) / 2;
          expect(edgeGap).toBeGreaterThanOrEqual(MIN_ITEM_GAP);
        }
      }
    }
  });
});

describe('Animals Audio Manifest', () => {
  it('6 种动物题目句、1~20 数量句齐全，且 N=2 全部读作“两只”', () => {
    const manifest = rawManifest as Record<string, string>;

    for (const item of animalsTheme.items) {
      expect(manifest[`q.count.${item.id}`]).toContain('数一数');
      expect(manifest[item.nameAudio]).toBe(item.label);

      for (let n = 1; n <= 20; n++) {
        const key = `total.${item.id}.${n}`;
        expect(manifest[key]).toBeTruthy();
        if (n === 2) {
          expect(manifest[key]).toContain('两只');
          expect(manifest[key]).not.toContain('二只');
          expect(manifest[key]).not.toContain('2只');
        }
      }
    }
  });
});
