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
/** v2.4：升到 2（关卡改为闯关解锁，旧数据关卡从头开始，见 §5.1）。 */
export const PROGRESS_VERSION = 2;
export const MAX_HISTORY = 500;

export const ENABLED_GAMES: readonly GameId[] = ['arith', 'compare', 'sequence'];

/** §6.4 / M3.2：素材已完成的主题才在选主题页显示（M6 之前只有小动物与奥特曼）。 */
export const ENABLED_THEMES: readonly ThemeId[] = ['animals', 'dinosaurs', 'vehicles', 'space', 'ultraman'];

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

/** §5.2（v2.4）：过关与解锁，一关中途不改变关卡；不再降级。 */
export const DIFFICULTY_CONFIG = {
  /** 一关一次答对的题数达到此值（5 颗金星）→ 过关。 */
  clearFirstTry: 5,
  /** 已实现的最高关；超过它的关在地图上显示为“还没做好”。 */
  maxLevels: {
    arith: 7,
    compare: 4,
    sequence: 6,
  },
  /** §3.1：地图上画出的关卡总数（设计中的最高关）。 */
  totalLevels: {
    arith: 7,
    compare: 4,
    sequence: 6,
  },
} as const;

export const AUDIO_CONFIG = {
  bgmVolumeNormal: 0.2,
  bgmVolumeDucked: 0.08,
  voiceVolume: 1.0,
  // M7：音效文件统一到 −21 dB RMS（和旁白同级），播放时再低约 4 dB，不盖过旁白
  sfxVolume: 0.6,
  // M7：奖励页小曲和“全部答对”语音同时开始，小曲压低一点
  musicVolume: 0.45,
} as const;

export const FONT_NUMBER = 'NumberFont, "Arial Rounded MT Bold", "Nunito", sans-serif';
export const FONT_UI = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

export const SCENE_KEYS = {
  BOOT: 'BootScene',
  PRELOAD: 'PreloadScene',
  START: 'StartScene',
  THEME_SELECT: 'ThemeSelectScene',
  GAME_SELECT: 'GameSelectScene',
  MAP: 'MapScene',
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
  PLAY_TIMER: 'playTimer',
} as const;
