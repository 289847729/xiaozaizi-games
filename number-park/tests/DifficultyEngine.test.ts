import { describe, expect, it } from 'vitest';
import { DifficultyEngine } from '../src/core/DifficultyEngine';
import { ProgressStore, type StorageLike } from '../src/core/ProgressStore';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

describe('DifficultyEngine', () => {
  it('does not level up mid-round, and upgrades at next round start after 4 first-try answers', () => {
    const store = new ProgressStore(new MemoryStorage());
    const engine = new DifficultyEngine(store);

    for (let i = 0; i < 4; i++) {
      const res = engine.recordAnswer('count', true);
      expect(res.level).toBe(1);
    }

    expect(engine.getLevel('count')).toBe(1);
    const roundStart = engine.onRoundStart('count');
    expect(roundStart).toEqual({ leveledUp: true, level: 2 });
    expect(engine.onRoundStart('count')).toEqual({ leveledUp: false, level: 2 });
  });

  it('demotes immediately mid-round after 2 prompted answers and never goes below L1', () => {
    const store = new ProgressStore(new MemoryStorage());
    store.setGameLevel('compare', 3);
    const engine = new DifficultyEngine(store);

    expect(engine.recordAnswer('compare', false).level).toBe(3);
    const secondWrong = engine.recordAnswer('compare', false);
    expect(secondWrong.demoted).toBe(true);
    expect(secondWrong.level).toBe(2);

    // 已经到 L1 后再连错也不低于 L1
    store.setGameLevel('compare', 1);
    engine.recordAnswer('compare', false);
    const atFloor = engine.recordAnswer('compare', false);
    expect(atFloor.level).toBe(1);
    expect(atFloor.demoted).toBe(false);
  });

  it('resets win streak when a non-first-try answer interrupts it and clamps to maxLevel', () => {
    const store = new ProgressStore(new MemoryStorage());
    const engine = new DifficultyEngine(store);

    engine.recordAnswer('sequence', true);
    engine.recordAnswer('sequence', true);
    engine.recordAnswer('sequence', true);
    engine.recordAnswer('sequence', false); // 打断连胜
    engine.recordAnswer('sequence', true);

    expect(engine.onRoundStart('sequence')).toEqual({ leveledUp: false, level: 1 });

    // 边界：不超过最高级（count=4, compare=5, sequence=6）
    store.setGameLevel('count', 4);
    for (let i = 0; i < 5; i++) {
      engine.recordAnswer('count', true);
    }
    expect(engine.onRoundStart('count')).toEqual({ leveledUp: false, level: 4 });
  });
});
