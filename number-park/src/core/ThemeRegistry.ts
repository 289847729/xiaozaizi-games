import { ENABLED_THEMES } from '../config';
import { ALL_THEMES } from '../themes';
import type { ThemeConfig, ThemeId } from '../themes/types';

export interface PrivateProbeData {
  presentFiles: string[];
  missingFiles: string[];
  itemsMap: Record<string, string>;
}

const DEFAULT_PRIVATE_PROBE: PrivateProbeData =
  typeof __ULTRAMAN_ASSETS__ !== 'undefined'
    ? __ULTRAMAN_ASSETS__
    : {
        presentFiles: [],
        missingFiles: [
          'bg.png',
          'mascot-idle.png',
          'mascot-happy.png',
          'mascot-think.png',
          'item-1.png',
          'item-2.png',
          'item-3.png',
          'item-4.png',
          'items.json',
          'path.png',
          'cover.png',
        ],
        itemsMap: {},
      };

/** 校验并注册可用主题；未启用（§M3.2 ENABLED_THEMES）或私有素材缺失时自动隐藏。 */
export class ThemeRegistry {
  private readonly allThemes: ThemeConfig[];
  private readonly availableThemes: ThemeConfig[] = [];
  private readonly missingByTheme = new Map<ThemeId, string[]>();

  constructor(
    themes: ThemeConfig[] = ALL_THEMES,
    privateProbe: PrivateProbeData = DEFAULT_PRIVATE_PROBE,
    logger: Pick<Console, 'info' | 'warn'> = console,
    enabledIds: readonly ThemeId[] = ENABLED_THEMES,
  ) {
    this.allThemes = themes.map((t) => structuredClone(t));
    const enabled = new Set<ThemeId>(enabledIds);

    for (const theme of this.allThemes) {
      if (!enabled.has(theme.id)) {
        logger.info(
          `[ThemeRegistry] 主题 "${theme.name}" (${theme.id}) 素材未完成，已隐藏（不在 ENABLED_THEMES 中）`,
        );
        continue;
      }
      if (!this.validateBasic(theme, logger)) continue;

      if (theme.private) {
        if (privateProbe.missingFiles.length > 0) {
          this.missingByTheme.set(theme.id, [...privateProbe.missingFiles]);
          logger.info(
            `[ThemeRegistry] 私有主题 "${theme.name}" (${theme.id}) 已自动隐藏，缺少文件: ${privateProbe.missingFiles.join(', ')}`,
          );
          continue;
        }
        theme.items = theme.items.map((item) => ({
          ...item,
          label: privateProbe.itemsMap[item.id] || item.label || item.id,
        }));
      }

      this.availableThemes.push(theme);
    }
  }

  private validateBasic(theme: ThemeConfig, logger: Pick<Console, 'warn'>): boolean {
    if (!theme.background || !theme.cover || !theme.pathTile) {
      logger.warn(`[ThemeRegistry] 主题 ${theme.id} 缺少背景/封面/踏脚石配置，已跳过`);
      return false;
    }
    if (!theme.mascot?.idle || !theme.mascot?.happy || !theme.mascot?.think) {
      logger.warn(`[ThemeRegistry] 主题 ${theme.id} 缺少主角三态配置，已跳过`);
      return false;
    }
    if (!Array.isArray(theme.items) || theme.items.length < 4) {
      logger.warn(`[ThemeRegistry] 主题 ${theme.id} 可数物件少于 4 种，已跳过`);
      return false;
    }
    return true;
  }

  getAllThemes(): ThemeConfig[] {
    return this.allThemes;
  }

  getAvailableThemes(): ThemeConfig[] {
    return this.availableThemes;
  }

  getTheme(id: ThemeId): ThemeConfig | undefined {
    return this.availableThemes.find((t) => t.id === id);
  }

  getDefaultTheme(): ThemeConfig {
    return this.availableThemes[0] ?? this.allThemes[0];
  }

  isAvailable(id: ThemeId): boolean {
    return this.availableThemes.some((t) => t.id === id);
  }

  getMissingFiles(id: ThemeId): string[] {
    return this.missingByTheme.get(id) ?? [];
  }
}
