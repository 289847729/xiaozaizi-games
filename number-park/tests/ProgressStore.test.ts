import { describe, expect, it } from 'vitest';
import { MAX_HISTORY, PROGRESS_STORAGE_KEY, PROGRESS_VERSION } from '../src/config';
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

describe('ProgressStore', () => {
  it('initializes default progress and persists changes', () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore(storage);

    expect(store.getProgress().version).toBe(PROGRESS_VERSION);
    expect(store.getStars()).toBe(0);
    expect(store.getGameProgress('arith').level).toBe(1);
    expect(store.getSymbolIntroCount()).toEqual({ plus: 0, minus: 0, equal: 0 });

    store.addStars(5);
    store.setLastTheme('animals');
    store.recordAnswer('arith', 1, true, 1000);
    store.incrementSymbolIntroCount('plus');

    const reloaded = new ProgressStore(storage);
    expect(reloaded.getStars()).toBe(5);
    expect(reloaded.getLastTheme()).toBe('animals');
    expect(reloaded.getGameProgress('arith').totalAnswered).toBe(1);
    expect(reloaded.getGameProgress('arith').firstTryCorrect).toBe(1);
    expect(reloaded.getSymbolIntroCount()).toEqual({ plus: 1, minus: 0, equal: 0 });
    expect(reloaded.getProgress().history).toHaveLength(1);
  });

  it('migrates v1 count-era progress without resetting stars, backfills arith/symbolIntroCount and drops count', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        stars: 25,
        lastTheme: 'animals',
        games: {
          count: { level: 4, streakRight: 2, streakWrong: 0, totalAnswered: 18, firstTryCorrect: 16 },
          compare: { level: 2, streakRight: 1, streakWrong: 0, totalAnswered: 4, firstTryCorrect: 3 },
          sequence: { level: 1, streakRight: 0, streakWrong: 0, totalAnswered: 0, firstTryCorrect: 0 },
        },
        history: [
          { ts: 100, game: 'count', level: 1, firstTry: true },
          { ts: 200, game: 'compare', level: 2, firstTry: false },
        ],
      }),
    );

    const store = new ProgressStore(storage);
    const p = store.getProgress();

    expect(p.stars).toBe(25);
    expect(p.lastTheme).toBe('animals');
    expect(p.games.arith).toEqual({
      level: 1,
      cleared: [],
      streakRight: 0,
      streakWrong: 0,
      totalAnswered: 0,
      firstTryCorrect: 0,
    });
    expect(p.games.compare.level).toBe(1); // v2.4：关卡从头开始
    expect(p.games.compare.totalAnswered).toBe(4); // 统计保留
    expect((p.games as Record<string, unknown>).count).toBeUndefined();
    expect(p.symbolIntroCount).toEqual({ plus: 0, minus: 0, equal: 0 });
    expect(p.settings).toEqual({ bgm: true, playLimitMin: 15 });
    expect(p.history).toEqual([{ ts: 200, game: 'compare', level: 2, firstTry: false }]);
  });

  it('backfills settings.bgm=true when an older v1 record lacks settings, and persists toggles', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        stars: 7,
        games: { arith: { level: 2, streakRight: 0, streakWrong: 0, totalAnswered: 0, firstTryCorrect: 0 } },
        symbolIntroCount: { plus: 3, minus: 1, equal: 3 },
      }),
    );

    const store = new ProgressStore(storage);
    expect(store.getStars()).toBe(7);
    expect(store.getSettings()).toEqual({ bgm: true, playLimitMin: 15 });

    store.setBgmEnabled(false);
    const reloaded = new ProgressStore(storage);
    expect(reloaded.getSettings()).toEqual({ bgm: false, playLimitMin: 15 });
  });

  it('v2.4 setUnlockedLevel：第 N 关成为当前关，第 N 关及以后的过关记录删掉，更低的保留', () => {
    const store = new ProgressStore(new MemoryStorage());
    store.markCleared('arith', 1);
    store.markCleared('arith', 2);
    store.markCleared('arith', 3);
    store.setGameLevel('arith', 4);

    store.setUnlockedLevel('arith', 2);
    expect(store.getGameProgress('arith')).toMatchObject({ level: 2, cleared: [1] });

    store.setUnlockedLevel('arith', 4);
    expect(store.getGameProgress('arith')).toMatchObject({ level: 4, cleared: [1] }); // 2、3 显示为“已解锁、没过关”
  });

  it('v2.4 markCleared 不重复、保持升序，并能读回', () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore(storage);
    store.markCleared('arith', 3);
    store.markCleared('arith', 1);
    store.markCleared('arith', 3);
    expect(store.getGameProgress('arith').cleared).toEqual([1, 3]);
    expect(new ProgressStore(storage).getGameProgress('arith').cleared).toEqual([1, 3]);
  });

  it('v2.4 读到坏的 cleared 只丢弃坏的部分', () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore(storage);
    store.addStars(9);
    const raw = JSON.parse(storage.getItem(PROGRESS_STORAGE_KEY)!);
    raw.games.arith.level = 3;
    raw.games.arith.cleared = [2, 'x', 1, 0, 2.5, 1];
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(raw));
    const reloaded = new ProgressStore(storage);
    expect(reloaded.getGameProgress('arith')).toMatchObject({ level: 3, cleared: [1, 2] });
    expect(reloaded.getStars()).toBe(9);
  });

  it('v2.4 迁移：version 1 的数据关卡从第 1 关开始，星星、设置、符号计数、历史、统计都不变，写回 version 2', () => {
    const storage = new MemoryStorage();
    const m33 = {
      version: 1,
      stars: 137,
      lastTheme: 'animals',
      games: {
        arith: { level: 4, streakRight: 2, streakWrong: 0, totalAnswered: 60, firstTryCorrect: 51 },
        compare: { level: 1, streakRight: 0, streakWrong: 0, totalAnswered: 0, firstTryCorrect: 0 },
        sequence: { level: 1, streakRight: 0, streakWrong: 0, totalAnswered: 0, firstTryCorrect: 0 },
      },
      symbolIntroCount: { plus: 3, minus: 3, equal: 3 },
      settings: { bgm: false },
      lastRound: { arith: ['add:10:4'] },
      missedLastRound: { arith: ['sub:14:4'] },
      history: [{ ts: 5, game: 'arith', level: 4, firstTry: true }],
    };
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(m33));
    const store = new ProgressStore(storage);
    const p = store.getProgress();
    expect(p.version).toBe(2);
    expect(p.games.arith).toEqual({
      level: 1,
      cleared: [],
      streakRight: 2,
      streakWrong: 0,
      totalAnswered: 60,
      firstTryCorrect: 51,
    });
    expect(p.stars).toBe(137);
    expect(p.lastTheme).toBe('animals');
    expect(p.symbolIntroCount).toEqual({ plus: 3, minus: 3, equal: 3 });
    expect(p.settings).toEqual({ bgm: false, playLimitMin: 15 });
    expect(p.history).toEqual([{ ts: 5, game: 'arith', level: 4, firstTry: true }]);
    expect(p.lastRound).toEqual({});
    expect(p.missedLastRound).toEqual({});
    expect(JSON.parse(storage.getItem(PROGRESS_STORAGE_KEY)!).version).toBe(2);

    // 迁移只做一次：之后的进度照常保存，不会再被清掉
    store.markCleared('arith', 1);
    store.setGameLevel('arith', 2);
    expect(new ProgressStore(storage).getGameProgress('arith')).toMatchObject({ level: 2, cleared: [1] });
    expect(new ProgressStore(storage).getStars()).toBe(137);
  });

  it('v2.2：lastRound / missedLastRound 能保存、读回；格式不对的部分丢弃，不重置整个进度', () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore(storage);
    store.addStars(12);
    store.setRoundRecord('arith', ['add:3:2', 'add:1:1'], ['add:1:1']);
    const reloaded = new ProgressStore(storage);
    expect(reloaded.getLastRound('arith')).toEqual(['add:3:2', 'add:1:1']);
    expect(reloaded.getMissedLastRound('arith')).toEqual(['add:1:1']);

    const raw = JSON.parse(storage.getItem(PROGRESS_STORAGE_KEY)!);
    raw.lastRound = { arith: ['add:3:2', 42, null], count: ['x'] };
    raw.missedLastRound = 'broken';
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(raw));
    const sanitized = new ProgressStore(storage);
    expect(sanitized.getStars()).toBe(12);
    expect(sanitized.getProgress().lastRound).toEqual({ arith: ['add:3:2'] });
    expect(sanitized.getProgress().missedLastRound).toEqual({});
  });

  it('truncates history to MAX_HISTORY (500)', () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore(storage);

    for (let i = 0; i < MAX_HISTORY + 25; i++) {
      store.recordAnswer('compare', 2, i % 2 === 0, i);
    }

    const history = store.getProgress().history;
    expect(history).toHaveLength(MAX_HISTORY);
    expect(history[0].ts).toBe(25);
    expect(history[history.length - 1].ts).toBe(MAX_HISTORY + 24);
  });

  it('resets silently when stored JSON is corrupted', () => {
    const storage = new MemoryStorage();
    storage.setItem(PROGRESS_STORAGE_KEY, '{bad-json!!!');

    const store = new ProgressStore(storage);
    expect(store.getProgress().version).toBe(PROGRESS_VERSION);
    expect(store.getStars()).toBe(0);
    expect(store.getProgress().history).toEqual([]);
  });

  it('resets silently when version mismatches or required fields are invalid', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      PROGRESS_STORAGE_KEY,
      JSON.stringify({ version: 99, stars: 42, games: {} }),
    );

    const store = new ProgressStore(storage);
    expect(store.getProgress().version).toBe(PROGRESS_VERSION);
    expect(store.getStars()).toBe(0);

    store.addStars(3);
    store.reset();
    expect(store.getStars()).toBe(0);
  });
  it('M7：休息提醒默认 15 分钟，只接受 0/10/15/20；restUntil 能保存和清除；重置进度保留家长设置', () => {
    const storage = new MemoryStorage();
    const store = new ProgressStore(storage);
    expect(store.getSettings().playLimitMin).toBe(15);
    store.setPlayLimit(10);
    store.setBgmEnabled(false);
    store.setRestUntil(123456);
    store.addStars(7);
    store.recordAnswer('arith', 1, true);
    const reloaded = new ProgressStore(storage);
    expect(reloaded.getSettings()).toEqual({ bgm: false, playLimitMin: 10 });
    expect(reloaded.getRestUntil()).toBe(123456);
    reloaded.setRestUntil(0);
    expect(new ProgressStore(storage).getRestUntil()).toBe(0);
    reloaded.reset();
    const afterReset = new ProgressStore(storage);
    expect(afterReset.getStars()).toBe(0);
    expect(afterReset.getGameProgress('arith').totalAnswered).toBe(0);
    expect(afterReset.getSettings()).toEqual({ bgm: false, playLimitMin: 10 });
    // 非法值回到默认 15
    const raw = JSON.parse(storage.getItem(PROGRESS_STORAGE_KEY) as string);
    raw.settings.playLimitMin = 7;
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(raw));
    expect(new ProgressStore(storage).getSettings().playLimitMin).toBe(15);
  });
});
