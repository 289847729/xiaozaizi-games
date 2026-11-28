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
    expect(store.getGameProgress('count').level).toBe(1);

    store.addStars(5);
    store.setLastTheme('animals');
    store.recordAnswer('count', 1, true, 1000);

    const reloaded = new ProgressStore(storage);
    expect(reloaded.getStars()).toBe(5);
    expect(reloaded.getLastTheme()).toBe('animals');
    expect(reloaded.getGameProgress('count').totalAnswered).toBe(1);
    expect(reloaded.getGameProgress('count').firstTryCorrect).toBe(1);
    expect(reloaded.getProgress().history).toHaveLength(1);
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
