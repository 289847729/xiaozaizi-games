import { describe, expect, it } from 'vitest';
import { DIFFICULTY_CONFIG } from '../src/config';
import { DifficultyEngine, levelNodeState } from '../src/core/DifficultyEngine';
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

function setup(level = 1, cleared: number[] = []) {
  const store = new ProgressStore(new MemoryStorage());
  store.setGameLevel('arith', level);
  for (const c of cleared) store.markCleared('arith', c);
  return { store, engine: new DifficultyEngine(store) };
}

const MAX = DIFFICULTY_CONFIG.maxLevels.arith;

describe('DifficultyEngine（§5.2 v2.4 过关与解锁）', () => {
  it('当前关 5 颗金星 → 过关并解锁下一关', () => {
    const { store, engine } = setup(2, [1]);
    expect(engine.onRoundEnd('arith', 2, 5)).toEqual({ level: 2, perfect: true, newlyCleared: true, unlockedNext: true });
    expect(store.getGameProgress('arith')).toMatchObject({ level: 3, cleared: [1, 2] });
  });

  it('没过关（≤ 4 颗金星）什么都不变，不降级', () => {
    const { store, engine } = setup(3, [1, 2]);
    for (const n of [4, 3, 2, 0]) {
      expect(engine.onRoundEnd('arith', 3, n)).toEqual({ level: 3, perfect: false, newlyCleared: false, unlockedNext: false });
    }
    expect(store.getGameProgress('arith')).toMatchObject({ level: 3, cleared: [1, 2] });
  });

  it('重玩已过的关：过关与否都不改变 level', () => {
    const { store, engine } = setup(3, [1, 2]);
    expect(engine.onRoundEnd('arith', 1, 5)).toEqual({ level: 1, perfect: true, newlyCleared: false, unlockedNext: false });
    engine.onRoundEnd('arith', 1, 1);
    expect(store.getGameProgress('arith')).toMatchObject({ level: 3, cleared: [1, 2] });
  });

  it('家长解锁后第一次过一个更低的关：记为过关，但不改 level', () => {
    const { store, engine } = setup(3, []);
    expect(engine.onRoundEnd('arith', 1, 5)).toEqual({ level: 1, perfect: true, newlyCleared: true, unlockedNext: false });
    expect(store.getGameProgress('arith')).toMatchObject({ level: 3, cleared: [1] });
  });

  it('不会解锁超过已实现最高关的关', () => {
    const { store, engine } = setup(MAX, Array.from({ length: MAX - 1 }, (_, i) => i + 1));
    expect(engine.onRoundEnd('arith', MAX, 5)).toMatchObject({ perfect: true, newlyCleared: true, unlockedNext: false });
    expect(store.getGameProgress('arith').level).toBe(MAX);
    expect(store.getGameProgress('arith').cleared).toContain(MAX);
  });

  it('maxLevels 调高后：已过了原来最高关的孩子 syncUnlock 自动解锁新的一关', () => {
    // 模拟“原来最高关是 MAX - 1，孩子已经过了它”
    const { store, engine } = setup(MAX - 1, Array.from({ length: MAX - 1 }, (_, i) => i + 1));
    expect(engine.syncUnlock('arith')).toBe(true);
    expect(store.getGameProgress('arith').level).toBe(MAX);
    expect(engine.syncUnlock('arith')).toBe(false);
  });

  it('当前关没过时 syncUnlock 什么都不做', () => {
    const { store, engine } = setup(2, [1]);
    expect(engine.syncUnlock('arith')).toBe(false);
    expect(store.getGameProgress('arith').level).toBe(2);
  });

  it('一关中途记答案不改关卡', () => {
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

  it('getLevel 按已实现最高关裁剪；地图总关数大于等于已实现最高关', () => {
    const { store, engine } = setup(1);
    store.setUnlockedLevel('arith', 99);
    expect(engine.getLevel('arith')).toBe(MAX);
    store.setUnlockedLevel('arith', 2);
    expect(engine.getLevel('arith')).toBe(2);
    expect(engine.getTotalLevels('arith')).toBe(7);
    expect(engine.getTotalLevels('arith')).toBeGreaterThanOrEqual(MAX);
  });

  it('§3.1 地图关卡状态：已过关 / 已解锁没过关 / 当前关 / 未解锁 / 还没做好', () => {
    const states = (level: number, cleared: number[], max: number) =>
      [1, 2, 3, 4, 5, 6, 7].map((n) => levelNodeState(n, level, cleared, max)).join(',');
    expect(states(1, [], 7)).toBe('current,locked,locked,locked,locked,locked,locked');
    expect(states(3, [1, 2], 7)).toBe('cleared,cleared,current,locked,locked,locked,locked');
    expect(states(3, [1], 7)).toBe('cleared,unlocked,current,locked,locked,locked,locked');
    expect(states(4, [1, 2, 3, 4], 4)).toBe('cleared,cleared,cleared,cleared,soon,soon,soon');
    expect(states(7, [1, 2, 3, 4, 5, 6, 7], 7)).toBe('cleared,cleared,cleared,cleared,cleared,cleared,cleared');
  });
});
