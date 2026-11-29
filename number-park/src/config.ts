import type { GameId } from './games/types';
import type { ThemeId } from './themes/types';

export const GAME_WIDTH = 1920;
export const GAME_HEIGHT = 1080;

export const QUESTIONS_PER_ROUND = 5;
export const HOVER_SPEAK_DELAY_MS = 300;
export const REWARD_BUTTON_DELAY_MS = 3000;
export const SYMBOL_INTRO_MAX_COUNT = 3;
/** §4.1.1：和上一关最多有几道相同的算式。 */
export const MAX_REPEAT_FROM_LAST_ROUND = 2;
/** §6.3 / M3.2：答对后进入下一题的硬上限（毫秒）。 */
export const ADVANCE_GUARD_MS = 9000;

/** §1.2 硬性规则：点击目标 ≥ 140×140，相邻间距 ≥ 40px */
export const MIN_HIT_SIZE = 140;
export const MIN_ITEM_GAP = 40;

export const PROGRESS_STORAGE_KEY = 'number-park:v1';
export const PROGRESS_VERSION = 1;
export const MAX_HISTORY = 500;

export const ENABLED_GAMES: readonly GameId[] = ['arith'];

/** §6.4 / M3.2：素材已完成的主题才在选主题页显示（M6 之前只有小动物与奥特曼）。 */
export const ENABLED_THEMES: readonly ThemeId[] = ['animals', 'ultraman'];

/** §7：家长页入口长按时长（毫秒）。 */
export const PARENT_GEAR_HOLD_MS = 3000;

/** §6.4：背景音乐与庆祝小曲。所有主题共用一首。 */
export const MUSIC_CONFIG = {
  menuBgmKey: 'bgm.menu',
  menuBgmFile: 'audio/common/bgm-menu.mp3',
  menuBgmFadeInMs: 800,
  menuBgmFadeOutMs: 500,
  celebrateKey: 'music.celebrate',
  celebrateFile: 'audio/common/music-celebrate.ogg',
} as const;

/** §5.2（v2.2）：按整关判定升降级，一关中途不改变级别。 */
export const DIFFICULTY_CONFIG = {
  /** 一关一次答对的题数达到此值（5 颗金星）→ 下一关 N + 1。 */
  levelUpFirstTry: 5,
  /** 一关一次答对的题数 ≤ 此值 → 下一次悄悄降一关。 */
  levelDownMaxFirstTry: 2,
  maxLevels: {
    arith: 4,
    compare: 4,
    sequence: 6,
  },
} as const;

export const AUDIO_CONFIG = {
  bgmVolumeNormal: 0.2,
  bgmVolumeDucked: 0.08,
  voiceVolume: 1.0,
  sfxVolume: 0.75,
  musicVolume: 0.6,
} as const;

export const FONT_NUMBER = 'NumberFont, "Arial Rounded MT Bold", "Nunito", sans-serif';
export const FONT_UI = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  START: 'StartScene',
  THEME_SELECT: 'ThemeSelectScene',
  GAME_SELECT: 'GameSelectScene',
  REWARD: 'RewardScene',
  PARENT: 'ParentScene',
  ARITH: 'ArithScene',
  COMPARE: 'CompareScene',
  SEQUENCE: 'SequenceScene',
} as const;

export const REGISTRY_KEYS = {
  PROGRESS: 'progressStore',
  THEMES: 'themeRegistry',
  AUDIO: 'audioManager',
  DIFFICULTY: 'difficultyEngine',
} as const;
