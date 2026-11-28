import { animalsTheme } from './animals';
import { dinosaursTheme } from './dinosaurs';
import { vehiclesTheme } from './vehicles';
import { spaceTheme } from './space';
import { ultramanTheme } from './ultraman';
import type { ThemeConfig } from './types';

export const ALL_THEMES: ThemeConfig[] = [
  animalsTheme,
  dinosaursTheme,
  vehiclesTheme,
  spaceTheme,
  ultramanTheme,
];

export type { ThemeConfig, ThemeId, ThemeItem } from './types';
