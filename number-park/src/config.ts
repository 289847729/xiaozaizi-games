export const GAME_WIDTH = 1920;
export const GAME_HEIGHT = 1080;

export const QUESTIONS_PER_ROUND = 5;
export const HOVER_SPEAK_DELAY_MS = 300;
export const REWARD_BUTTON_DELAY_MS = 3000;

/** §1.2 硬性规则：点击目标 ≥ 140×140，相邻间距 ≥ 40px */
export const MIN_HIT_SIZE = 140;
export const MIN_ITEM_GAP = 40;

export const PROGRESS_STORAGE_KEY = 'number-park:v1';
export const PROGRESS_VERSION = 1;
export const MAX_HISTORY = 500;

export const DIFFICULTY_CONFIG = {
  streakToLevelUp: 4,
  streakToLevelDown: 2,
  maxLevels: {
    count: 4,
    compare: 5,
    sequence: 6,
  },
} as const;

export const AUDIO_CONFIG = {
  bgmVolumeNormal: 0.2,
  bgmVolumeDucked: 0.08,
  voiceVolume: 1.0,
  sfxVolume: 0.75,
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
  COUNT: 'CountScene',
  COMPARE: 'CompareScene',
  SEQUENCE: 'SequenceScene',
} as const;

export const REGISTRY_KEYS = {
  PROGRESS: 'progressStore',
  THEMES: 'themeRegistry',
  AUDIO: 'audioManager',
  DIFFICULTY: 'difficultyEngine',
} as const;
