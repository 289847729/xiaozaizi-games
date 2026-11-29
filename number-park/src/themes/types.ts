export type ThemeId = 'animals' | 'dinosaurs' | 'vehicles' | 'space' | 'ultraman';

/** v2.2：主题专属庆祝特效，见 §8.5。 */
export type ThemeEffectsId = 'animals' | 'dinosaurs' | 'vehicles' | 'space' | 'ultraman';

/** v2.4：闯关地图的主题外观（§3.1）；主题没配置时用通用草地地图。 */
export interface ThemeMapConfig {
  /** 地图标题，如“动物园”。 */
  title: string;
  /** 装饰：zoo = 入口拱门、栅栏、树（全部代码绘制）。 */
  decor: 'zoo';
}

export interface ThemeItem {
  id: string;
  image: string;
  measureWord: string;
  nameAudio: string;
  label?: string;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  private?: boolean;
  background: string;
  cover: string;
  mascot: {
    idle: string;
    happy: string;
    think: string;
  };
  items: ThemeItem[];
  pathTile: string;
  palette: {
    primary: string;
    accent: string;
    bg: string;
  };
  voice: {
    intro: string;
    praise: string[];
  };
  effects: ThemeEffectsId;
  map?: ThemeMapConfig;
}
