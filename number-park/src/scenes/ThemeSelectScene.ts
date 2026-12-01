import Phaser from 'phaser';
import { FONT_NUMBER, FONT_UI, MUSIC_CONFIG, REGISTRY_KEYS, SCENE_KEYS } from '../config';
import { AudioManager } from '../core/AudioManager';
import type { ProgressStore } from '../core/ProgressStore';
import type { ThemeRegistry } from '../core/ThemeRegistry';
import type { ThemeConfig, ThemeId } from '../themes/types';
import { BigButton } from '../ui/BigButton';

export interface ThemeCardRef {
  themeId: ThemeId;
  button: BigButton;
}

/** 选主题页：可用主题卡排成一行，悬停 300ms 读主题名；私有主题素材缺失时自动隐藏。 */
export class ThemeSelectScene extends Phaser.Scene {
  public themeCards: ThemeCardRef[] = [];

  constructor() {
    super(SCENE_KEYS.THEME_SELECT);
  }

  create(): void {
    this.themeCards = [];
    const { width, height } = this.scale;
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    const store = this.game.registry.get(REGISTRY_KEYS.PROGRESS) as ProgressStore;
    const available = themes.getAvailableThemes();
    const defaultTheme = themes.getDefaultTheme();

    // §6.4：菜单类页面循环播放背景音乐（家长可在家长页关闭）
    if (store.getSettings().bgm) {
      AudioManager.get(this).startMenuBgm(this, MUSIC_CONFIG.menuBgmKey);
    }

    this.add.image(width / 2, height / 2, `${defaultTheme.id}-bg`).setDisplaySize(width, height);

    // 顶部标题胶囊（家长辅助标识）
    const titleBg = this.add.graphics();
    titleBg.fillStyle(0xffffff, 0.92);
    titleBg.fillRoundedRect(width / 2 - 260, 56, 520, 96, 48);
    titleBg.lineStyle(5, 0x90caf9, 1);
    titleBg.strokeRoundedRect(width / 2 - 260, 56, 520, 96, 48);

    this.add
      .text(width / 2, 104, '选一个主题乐园', {
        fontFamily: FONT_UI,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#1e3a5f',
      })
      .setOrigin(0.5);

    // 右上角累计星星徽章
    this.renderStarBadge(width - 170, 104, store.getStars());

    // 主题卡横向排成一行
    const count = available.length;
    // M6：5 个主题时整体按比例缩小，保证一行放得下
    const fit = Math.min(1, (width - 80) / (count * 360 + Math.max(0, count - 1) * 64));
    const cardW = Math.round(360 * fit);
    const cardH = Math.round(440 * fit);
    const gap = Math.round(64 * fit);
    const totalW = count * cardW + Math.max(0, count - 1) * gap;
    const startX = (width - totalW) / 2 + cardW / 2;
    const cardY = height * 0.55;

    available.forEach((theme, idx) => {
      const x = startX + idx * (cardW + gap);
      const card = this.createThemeCard(theme, x, cardY, cardW, cardH, store);
      this.themeCards.push({ themeId: theme.id, button: card });
    });
  }

  private createThemeCard(
    theme: ThemeConfig,
    x: number,
    y: number,
    cardW: number,
    cardH: number,
    store: ProgressStore,
  ): BigButton {
    const primary = Phaser.Display.Color.HexStringToColor(theme.palette.primary).color;
    const btn = new BigButton(this, {
      x,
      y,
      width: cardW,
      height: cardH,
      radius: 42,
      fillColor: 0xffffff,
      shadowColor: 0xcbd5e1,
      borderColor: primary,
      borderWidth: 8,
      hoverAudioKey: theme.voice.intro,
      onClick: () => {
        store.setLastTheme(theme.id);
        this.scene.start(SCENE_KEYS.GAME_SELECT, { themeId: theme.id });
      },
    });

    const k = cardW / 360;
    const cover = this.add.image(0, -34 * k, `${theme.id}-cover`).setDisplaySize(296 * k, 296 * k);

    // 圆角遮罩让封面更柔润
    const pill = this.add.graphics();
    pill.fillStyle(primary, 1);
    pill.fillRoundedRect(-125 * k, 134 * k, 250 * k, 62 * k, 31 * k);

    const nameText = this.add
      .text(0, 165 * k, theme.name, {
        fontFamily: FONT_UI,
        fontSize: `${Math.round(36 * k)}px`,
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    btn.add([cover, pill, nameText]);
    return btn;
  }

  private renderStarBadge(x: number, y: number, stars: number): void {
    const badge = this.add.container(x, y);
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 0.94);
    bg.fillRoundedRect(-110, -40, 220, 80, 40);
    bg.lineStyle(4, 0xffca28, 1);
    bg.strokeRoundedRect(-110, -40, 220, 80, 40);

    const star = this.add.star(-48, 0, 5, 13, 26, 0xffca28);
    const countText = this.add
      .text(28, 0, String(stars), {
        fontFamily: FONT_NUMBER,
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#b45309',
      })
      .setOrigin(0.5);

    badge.add([bg, star, countText]);
  }
}
