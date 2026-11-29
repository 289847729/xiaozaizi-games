export type ThemeId = 'animals' | 'dinosaurs' | 'vehicles' | 'space' | 'ultraman';

/** v2.2：主题专属庆祝特效，见 §8.5。 */
export type ThemeEffectsId = 'animals' | 'dinosaurs' | 'vehicles' | 'space' | 'ultraman';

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
}
