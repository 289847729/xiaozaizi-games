import {
  MAX_HISTORY,
  PROGRESS_STORAGE_KEY,
  PROGRESS_VERSION,
  SYMBOL_INTRO_MAX_COUNT,
} from '../config';
import type { GameId } from '../games/types';
import type { ThemeId } from '../themes/types';

export interface GameProgress {
  /** v2.4：已解锁的最高关。 */
  level: number;
  /** v2.4：已过关（拿过 5 颗金星）的关卡号，升序不重复。 */
  cleared: number[];
  streakRight: number;
  streakWrong: number;
  totalAnswered: number;
  firstTryCorrect: number;
}

export type SymbolKey = 'plus' | 'minus' | 'equal';

export interface SymbolIntroCount {
  plus: number;
  minus: number;
  equal: number;
}

export interface AnswerHistoryEntry {
  ts: number;
  game: GameId;
  level: number;
  firstTry: boolean;
}

export interface Progress {
  version: 2;
  games: Record<GameId, GameProgress>;
  stars: number;
  lastTheme?: ThemeId;
  symbolIntroCount: SymbolIntroCount;
  history: AnswerHistoryEntry[];
  /** §5.1 家长设置；旧数据缺失时补默认值 { bgm: true }。 */
  settings: { bgm: boolean };
  /** v2.2：上一关的题目签名（如 "add:3:2"），用于去重；旧数据缺失时补 {}。 */
  lastRound: RoundSignatures;
  /** v2.2：上一关答错过的题目签名，用于错题再出；旧数据缺失时补 {}。 */
  missedLastRound: RoundSignatures;
}

export type RoundSignatures = Partial<Record<GameId, string[]>>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

const VALID_GAMES: GameId[] = ['arith', 'compare', 'sequence'];
const VALID_THEMES: ThemeId[] = ['animals', 'dinosaurs', 'vehicles', 'space', 'ultraman'];

function defaultGameProgress(): GameProgress {
  return {
    level: 1,
    cleared: [],
    streakRight: 0,
    streakWrong: 0,
    totalAnswered: 0,
    firstTryCorrect: 0,
  };
}

function defaultSymbolIntroCount(): SymbolIntroCount {
  return { plus: 0, minus: 0, equal: 0 };
}

export function createDefaultProgress(): Progress {
  return {
    version: PROGRESS_VERSION,
    games: {
      arith: defaultGameProgress(),
      compare: defaultGameProgress(),
      sequence: defaultGameProgress(),
    },
    stars: 0,
    symbolIntroCount: defaultSymbolIntroCount(),
    history: [],
    settings: { bgm: true },
    lastRound: {},
    missedLastRound: {},
  };
}

/** 只保留已知玩法下的字符串数组；不合法的部分丢弃，不影响其他字段（星星不会因此清零）。 */
function parseRoundSignatures(raw: unknown): RoundSignatures {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const out: RoundSignatures = {};
  for (const game of VALID_GAMES) {
    const list = src[game];
    if (Array.isArray(list)) {
      out[game] = list.filter((v): v is string => typeof v === 'string');
    }
  }
  return out;
}

function parseSettings(raw: unknown): { bgm: boolean } {
  if (!raw || typeof raw !== 'object') return { bgm: true };
  const s = raw as Record<string, unknown>;
  return { bgm: typeof s.bgm === 'boolean' ? s.bgm : true };
}

function isValidNumber(v: unknown, min = 0): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min;
}

function parseCleared(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const nums = raw.filter((v): v is number => Number.isInteger(v) && v >= 1);
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}

/** 读一个玩法的进度。fromV1 = true 时按 v2.4 迁移：关卡从头开始（level 1、cleared []），统计保留。 */
function parseGameProgress(raw: unknown, fromV1: boolean): GameProgress {
  if (!isValidGameProgress(raw)) return defaultGameProgress();
  const g = raw as unknown as Record<string, unknown>;
  return {
    level: fromV1 ? 1 : Math.floor(g.level as number),
    cleared: fromV1 ? [] : parseCleared(g.cleared),
    streakRight: g.streakRight as number,
    streakWrong: g.streakWrong as number,
    totalAnswered: g.totalAnswered as number,
    firstTryCorrect: g.firstTryCorrect as number,
  };
}

function isValidGameProgress(raw: unknown): boolean {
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

function parseSymbolIntroCount(raw: unknown): SymbolIntroCount {
  if (!raw || typeof raw !== 'object') return defaultSymbolIntroCount();
  const s = raw as Record<string, unknown>;
  return {
    plus: isValidNumber(s.plus, 0) ? Math.floor(s.plus) : 0,
    minus: isValidNumber(s.minus, 0) ? Math.floor(s.minus) : 0,
    equal: isValidNumber(s.equal, 0) ? Math.floor(s.equal) : 0,
  };
}

function parseProgress(raw: string | null): Progress | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    // v2.4：version 1 迁移到 2；其他版本整体重置
    if (!data || typeof data !== 'object' || (data.version !== 1 && data.version !== PROGRESS_VERSION)) {
      return null;
    }
    const fromV1 = data.version === 1;
    if (!isValidNumber(data.stars, 0)) return null;
    if (!data.games || typeof data.games !== 'object') return null;

    const rawGames = data.games as Record<string, unknown>;
    // v2 兼容：缺少的玩法补默认值，多出来的旧玩法（如 count）自动丢弃，不重置星星
    const games: Record<GameId, GameProgress> = {
      arith: parseGameProgress(rawGames.arith, fromV1),
      compare: parseGameProgress(rawGames.compare, fromV1),
      sequence: parseGameProgress(rawGames.sequence, fromV1),
    };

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

    const symbolIntroCount = parseSymbolIntroCount(data.symbolIntroCount);
    const settings = parseSettings(data.settings);
    // v2.2 兼容：旧数据没有这两个字段时补 {}，不整体重置
    // v2.4 迁移：关卡从头开始，上一关的记录一并清空
    const lastRound = fromV1 ? {} : parseRoundSignatures(data.lastRound);
    const missedLastRound = fromV1 ? {} : parseRoundSignatures(data.missedLastRound);

    return {
      version: PROGRESS_VERSION,
      games,
      stars: Math.floor(data.stars),
      ...(lastTheme ? { lastTheme } : {}),
      symbolIntroCount,
      history,
      settings,
      lastRound,
      missedLastRound,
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

/** 读写 localStorage 中的学习进度，损坏或版本不符时自动重置，旧版本结构兼容升级且保留星星。 */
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
    this.save();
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
    const g = this.state.games[game];
    return { ...g, cleared: [...g.cleared] };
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

  getSymbolIntroCount(): SymbolIntroCount {
    return { ...this.state.symbolIntroCount };
  }

  shouldIntroSymbol(symbol: SymbolKey): boolean {
    return this.state.symbolIntroCount[symbol] < SYMBOL_INTRO_MAX_COUNT;
  }

  incrementSymbolIntroCount(symbol: SymbolKey): number {
    this.state.symbolIntroCount[symbol] += 1;
    this.save();
    return this.state.symbolIntroCount[symbol];
  }

  setGameLevel(game: GameId, level: number): void {
    this.state.games[game].level = Math.max(1, Math.floor(level));
    this.save();
  }

  /** §5.2：记一次过关（已记过的不重复）。 */
  markCleared(game: GameId, level: number): void {
    const g = this.state.games[game];
    g.cleared = parseCleared([...g.cleared, Math.floor(level)]);
    this.save();
  }

  /**
   * §7 家长页“解锁到第 N 关”：第 N 关成为当前关；第 N 关及以后的过关记录删掉，
   * 更低的关保留（没过的在地图上显示为“已解锁、没过关”）。
   */
  setUnlockedLevel(game: GameId, level: number): void {
    const n = Math.max(1, Math.floor(level));
    const g = this.state.games[game];
    this.state.games[game] = { ...g, level: n, cleared: g.cleared.filter((c) => c < n) };
    this.save();
  }

  getSettings(): { bgm: boolean } {
    return { ...this.state.settings };
  }

  setBgmEnabled(enabled: boolean): void {
    this.state.settings.bgm = enabled;
    this.save();
  }

  getLastRound(game: GameId): string[] {
    return [...(this.state.lastRound[game] ?? [])];
  }

  getMissedLastRound(game: GameId): string[] {
    return [...(this.state.missedLastRound[game] ?? [])];
  }

  /** §4.1.1：一关结束时记下本关全部题目和答错过的题目，供下一关去重、错题再出。 */
  setRoundRecord(game: GameId, signatures: readonly string[], missed: readonly string[]): void {
    this.state.lastRound[game] = [...signatures];
    this.state.missedLastRound[game] = [...missed];
    this.save();
  }

  updateGameProgress(game: GameId, patch: Partial<GameProgress>): GameProgress {
    this.state.games[game] = { ...this.state.games[game], ...patch };
    this.save();
    return this.getGameProgress(game);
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
