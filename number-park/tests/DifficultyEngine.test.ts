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

function setup(level = 1) {
  const store = new ProgressStore(new MemoryStorage());
  store.setGameLevel('arith', level);
  return { store, engine: new DifficultyEngine(store) };
}

describe('DifficultyEngine（§5.2 v2.2 整关规则）', () => {
  it('5 题全部一次答对 → 下一关 N + 1', () => {
    const { store, engine } = setup(2);
    const res = engine.onRoundEnd('arith', 2, 5);
    expect(res).toEqual({ level: 2, nextLevel: 3, perfect: true, leveledUp: true, demoted: false });
    expect(store.getGameProgress('arith').level).toBe(3);
  });

  it('已经是最高关时全对：留在最高关（奖励页显示“再来一关”）', () => {
    const { engine } = setup(4);
    const res = engine.onRoundEnd('arith', 4, 5);
    expect(res.perfect).toBe(true);
    expect(res.leveledUp).toBe(false);
    expect(res.nextLevel).toBe(engine.getMaxLevel('arith'));
  });

  it('一次答对 3~4 道 → 留在本关', () => {
    const { engine } = setup(3);
    expect(engine.onRoundEnd('arith', 3, 4).nextLevel).toBe(3);
    expect(engine.onRoundEnd('arith', 3, 3).nextLevel).toBe(3);
  });

  it('一次答对 ≤ 2 道 → 悄悄降一关，不低于第 1 关', () => {
    const { store, engine } = setup(3);
    const res = engine.onRoundEnd('arith', 3, 2);
    expect(res).toMatchObject({ nextLevel: 2, demoted: true, perfect: false });
    expect(store.getGameProgress('arith').level).toBe(2);
    expect(engine.onRoundEnd('arith', 2, 0).nextLevel).toBe(1);
    expect(engine.onRoundEnd('arith', 1, 0)).toMatchObject({ nextLevel: 1, demoted: false });
  });

  it('一关中途记答案不改级别', () => {
    const { store, engine } = setup(2);
    for (let i = 0; i < 5; i++) engine.recordAnswer('arith', 2, true);
    for (let i = 0; i < 5; i++) engine.recordAnswer('arith', 2, false);
    expect(store.getGameProgress('arith').level).toBe(2);
    expect(store.getGameProgress('arith').totalAnswered).toBe(10);
    expect(store.getGameProgress('arith').firstTryCorrect).toBe(5);
  });

  it('主动点小灯泡后答对不算一次答对（灰星）', () => {
    const { store, engine } = setup(1);
    expect(engine.recordAnswer('arith', 1, true, { usedHint: true })).toBe(false);
    expect(engine.recordAnswer('arith', 1, true)).toBe(true);
    expect(store.getGameProgress('arith').firstTryCorrect).toBe(1);
  });

  it('getLevel 按玩法最高级裁剪（家长页手动调级别后照常生效）', () => {
    const { store, engine } = setup(1);
    store.setLevelManual('arith', 99);
    expect(engine.getLevel('arith')).toBe(engine.getMaxLevel('arith'));
    store.setLevelManual('arith', 2);
    expect(engine.getLevel('arith')).toBe(2);
  });
});
