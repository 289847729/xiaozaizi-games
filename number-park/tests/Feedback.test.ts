import { describe, expect, it } from 'vitest';
import { WRONG_FIRST_KEYS, createShuffleCycle } from '../src/core/Feedback';

/** 可复现的伪随机数（mulberry32）。 */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('Feedback：答错语音随机循环（§5.3 v2.3）', () => {
  it('每连续 3 次正好三句各一次，相邻两次不相同（多个种子各 3000 次）', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const next = createShuffleCycle(WRONG_FIRST_KEYS, seeded(seed));
      const seq = Array.from({ length: 3000 }, () => next());
      for (let i = 0; i < seq.length; i += 3) {
        expect(new Set(seq.slice(i, i + 3)).size).toBe(3);
      }
      for (let i = 1; i < seq.length; i++) {
        expect(seq[i]).not.toBe(seq[i - 1]);
      }
    }
  });

  it('顺序确实是随机的：不同种子会得到不同的前几轮', () => {
    const firstRounds = new Set<string>();
    for (let seed = 1; seed <= 20; seed++) {
      const next = createShuffleCycle(WRONG_FIRST_KEYS, seeded(seed));
      firstRounds.add([next(), next(), next()].join(','));
    }
    expect(firstRounds.size).toBeGreaterThan(1);
  });
});
