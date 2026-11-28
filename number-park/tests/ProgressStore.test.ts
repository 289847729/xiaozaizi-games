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
    // 手动调到 L2 后，下一局不会因为之前的连胜而被 onRoundStart 升回 L3
    store.setLevelManual('arith', 99);
    expect(store.getGameProgress('arith').level).toBe(99); // 上限由 DifficultyEngine 按玩法最高级裁剪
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
