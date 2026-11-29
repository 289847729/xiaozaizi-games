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
      streakRight: 0,
      streakWrong: 0,
      totalAnswered: 0,
      firstTryCorrect: 0,
    });
    expect(p.games.compare.level).toBe(2);
    expect((p.games as Record<string, unknown>).count).toBeUndefined();
    expect(p.symbolIntroCount).toEqual({ plus: 0, minus: 0, equal: 0 });
    expect(p.settings).toEqual({ bgm: true });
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
    expect(store.getSettings()).toEqual({ bgm: true });

    store.setBgmEnabled(false);
    const reloaded = new ProgressStore(storage);
    expect(reloaded.getSettings()).toEqual({ bgm: false });
  });

  it('setLevelManual sets the level and clears both streak counters for the next round', () => {
    const store = new ProgressStore(new MemoryStorage());
    store.updateGameProgress('arith', { streakRight: 3, streakWrong: 1 });

    store.setLevelManual('arith', 2);

    const g = store.getGameProgress('arith');
    expect(g.level).toBe(2);
    expect(g.streakRight).toBe(0);
    expect(g.streakWrong).toBe(0);
    // 级别上限不在这里裁剪
    store.setLevelManual('arith', 99);
    expect(store.getGameProgress('arith').level).toBe(99); // 上限由 DifficultyEngine 按玩法最高级裁剪
  });

  it('v2.2 兼容：M3.2 时期的旧数据没有 lastRound / missedLastRound，补 {}，星星和其他字段不丢', () => {
    const storage = new MemoryStorage();
    const m32 = {
      version: 1,
      stars: 137,
      lastTheme: 'animals',
      games: {
        arith: { level: 3, streakRight: 2, streakWrong: 0, totalAnswered: 60, firstTryCorrect: 51 },
        compare: { level: 1, streakRight: 0, streakWrong: 0, totalAnswered: 0, firstTryCorrect: 0 },
        sequence: { level: 1, streakRight: 0, streakWrong: 0, totalAnswered: 0, firstTryCorrect: 0 },
      },
      symbolIntroCount: { plus: 3, minus: 3, equal: 3 },
      settings: { bgm: false },
      history: [{ ts: 5, game: 'arith', level: 3, firstTry: true }],
    };
    storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(m32));
    const store = new ProgressStore(storage);
    const p = store.getProgress();
    expect(p.stars).toBe(137);
    expect(p.games.arith.level).toBe(3);
    expect(p.games.arith.streakRight).toBe(2); // 不再使用，但保留
    expect(p.symbolIntroCount).toEqual({ plus: 3, minus: 3, equal: 3 });
    expect(p.settings).toEqual({ bgm: false });
    expect(p.lastRound).toEqual({});
    expect(p.missedLastRound).toEqual({});
    expect(store.getLastRound('arith')).toEqual([]);
    expect(store.getMissedLastRound('arith')).toEqual([]);
    // 写回后再读，星星仍在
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
});
