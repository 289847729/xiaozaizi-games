import { MAX_HISTORY, PROGRESS_STORAGE_KEY, PROGRESS_VERSION } from '../config';
import type { GameId } from '../games/types';
import type { ThemeId } from '../themes/types';

export interface GameProgress {
  level: number;
  streakRight: number;
  streakWrong: number;
  totalAnswered: number;
  firstTryCorrect: number;
}

export interface AnswerHistoryEntry {
  ts: number;
  game: GameId;
  level: number;
  firstTry: boolean;
}

export interface Progress {
  version: 1;
  games: Record<GameId, GameProgress>;
  stars: number;
  lastTheme?: ThemeId;
  history: AnswerHistoryEntry[];
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

const VALID_GAMES: GameId[] = ['count', 'compare', 'sequence'];
const VALID_THEMES: ThemeId[] = ['animals', 'dinosaurs', 'vehicles', 'space', 'ultraman'];

function defaultGameProgress(): GameProgress {
  return {
    level: 1,
    streakRight: 0,
    streakWrong: 0,
    totalAnswered: 0,
    firstTryCorrect: 0,
  };
}

export function createDefaultProgress(): Progress {
  return {
    version: PROGRESS_VERSION,
    games: {
      count: defaultGameProgress(),
      compare: defaultGameProgress(),
      sequence: defaultGameProgress(),
    },
    stars: 0,
    history: [],
  };
}

function isValidNumber(v: unknown, min = 0): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min;
}

function isValidGameProgress(raw: unknown): raw is GameProgress {
  if (!raw || typeof raw !== 'object') return false;
  const g = raw as Record<string, unknown>;
  return (
    isValidNumber(g.level, 1) &&
    isValidNumber(g.streakRight, 0) &&
    isValidNumber(g.streakWrong, 0) &&
    isValidNumber(g.totalAnswered, 0) &&
    isValidNumber(g.firstTryCorrect, 0)
  );
}

function parseProgress(raw: string | null): Progress | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    if (!data || typeof data !== 'object' || data.version !== PROGRESS_VERSION) {
      return null;
    }
    if (!isValidNumber(data.stars, 0)) return null;
    if (!data.games || typeof data.games !== 'object') return null;

    const rawGames = data.games as Record<string, unknown>;
    for (const gid of VALID_GAMES) {
      if (!isValidGameProgress(rawGames[gid])) return null;
    }

    const history = Array.isArray(data.history)
      ? data.history
          .filter(
            (e): e is AnswerHistoryEntry =>
              !!e &&
              typeof e === 'object' &&
              isValidNumber((e as AnswerHistoryEntry).ts, 0) &&
              VALID_GAMES.includes((e as AnswerHistoryEntry).game) &&
              isValidNumber((e as AnswerHistoryEntry).level, 1) &&
              typeof (e as AnswerHistoryEntry).firstTry === 'boolean',
          )
          .slice(-MAX_HISTORY)
      : [];

    const lastTheme =
      typeof data.lastTheme === 'string' && VALID_THEMES.includes(data.lastTheme as ThemeId)
        ? (data.lastTheme as ThemeId)
        : undefined;

    return {
      version: PROGRESS_VERSION,
      games: {
        count: { ...(rawGames.count as GameProgress) },
        compare: { ...(rawGames.compare as GameProgress) },
        sequence: { ...(rawGames.sequence as GameProgress) },
      },
      stars: data.stars,
      ...(lastTheme ? { lastTheme } : {}),
      history,
    };
  } catch {
    return null;
  }
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/** 读写 localStorage 中的学习进度，损坏或版本不符时自动重置。 */
export class ProgressStore {
  private readonly storage: StorageLike | null;
  private readonly key: string;
  private state: Progress;

  constructor(storage: StorageLike | null = getDefaultStorage(), key = PROGRESS_STORAGE_KEY) {
    this.storage = storage;
    this.key = key;
    this.state = this.load();
  }

  load(): Progress {
    let raw: string | null = null;
    try {
      raw = this.storage?.getItem(this.key) ?? null;
    } catch {
      raw = null;
    }
    const parsed = parseProgress(raw);
    if (!parsed) {
      this.state = createDefaultProgress();
      this.save();
      return this.getProgress();
    }
    this.state = parsed;
    return this.getProgress();
  }

  save(): void {
    try {
      this.storage?.setItem(this.key, JSON.stringify(this.state));
    } catch {
      // 隐私模式或存储受限时静默忽略
    }
  }

  getProgress(): Progress {
    return structuredClone(this.state);
  }

  getGameProgress(game: GameId): GameProgress {
    return { ...this.state.games[game] };
  }

  getStars(): number {
    return this.state.stars;
  }

  getLastTheme(): ThemeId | undefined {
    return this.state.lastTheme;
  }

  setLastTheme(themeId: ThemeId): void {
    this.state.lastTheme = themeId;
    this.save();
  }

  addStars(count: number): number {
    if (count > 0 && Number.isFinite(count)) {
      this.state.stars += Math.floor(count);
      this.save();
    }
    return this.state.stars;
  }

  setGameLevel(game: GameId, level: number): void {
    this.state.games[game].level = Math.max(1, Math.floor(level));
    this.save();
  }

  updateGameProgress(game: GameId, patch: Partial<GameProgress>): GameProgress {
    this.state.games[game] = { ...this.state.games[game], ...patch };
    this.save();
    return { ...this.state.games[game] };
  }

  recordAnswer(game: GameId, level: number, firstTry: boolean, ts = Date.now()): void {
    const g = this.state.games[game];
    g.totalAnswered += 1;
    if (firstTry) g.firstTryCorrect += 1;

    this.state.history.push({ ts, game, level, firstTry });
    if (this.state.history.length > MAX_HISTORY) {
      this.state.history = this.state.history.slice(-MAX_HISTORY);
    }
    this.save();
  }

  reset(): Progress {
    this.state = createDefaultProgress();
    this.save();
    return this.getProgress();
  }
}
