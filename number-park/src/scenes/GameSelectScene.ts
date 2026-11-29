import Phaser from 'phaser';
import { ENABLED_GAMES, FONT_NUMBER, FONT_UI, MUSIC_CONFIG, REGISTRY_KEYS, SCENE_KEYS } from '../config';
import type { GameId } from '../games/types';
import { AudioManager } from '../core/AudioManager';
import type { ProgressStore } from '../core/ProgressStore';
import type { ThemeRegistry } from '../core/ThemeRegistry';
import type { ThemeConfig, ThemeId } from '../themes/types';
import { BigButton } from '../ui/BigButton';

export interface GameSelectData {
  themeId?: ThemeId;
}

export interface GameCardRef {
  gameId: GameId;
  button: BigButton;
}

const GAME_META: Array<{ id: GameId; title: string; sceneKey: string; color: number; shadow: number }> = [
  { id: 'arith', title: '加减法', sceneKey: SCENE_KEYS.ARITH, color: 0x38bdf8, shadow: 0x0284c7 },
  { id: 'compare', title: '比一比', sceneKey: SCENE_KEYS.COMPARE, color: 0xfb923c, shadow: 0xea580c },
  { id: 'sequence', title: '数字接龙', sceneKey: SCENE_KEYS.SEQUENCE, color: 0x4ade80, shadow: 0x16a34a },
];

/** 选玩法页：仅显示 config.ts 中 ENABLED_GAMES 列出的已上线玩法卡（含直观图标与悬停语音）。 */
export class GameSelectScene extends Phaser.Scene {
  public homeButton?: BigButton;
  public gameCards: GameCardRef[] = [];
  public lastSelectedGame?: GameId;

  constructor() {
    super(SCENE_KEYS.GAME_SELECT);
  }

  create(data?: GameSelectData): void {
    this.gameCards = [];
    this.lastSelectedGame = undefined;

    const { width, height } = this.scale;
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    const store = this.game.registry.get(REGISTRY_KEYS.PROGRESS) as ProgressStore;
    const theme = (data?.themeId && themes.getTheme(data.themeId)) || themes.getDefaultTheme();

    // §6.4：菜单类页面循环播放背景音乐（页面切换不中断）
    if (store.getSettings().bgm) {
      AudioManager.get(this).startMenuBgm(this, MUSIC_CONFIG.menuBgmKey);
    }

    this.add.image(width / 2, height / 2, `${theme.id}-bg`).setDisplaySize(width, height);

    // 左上角“小房子”返回按钮（≥ 140×140）
    this.homeButton = this.createHomeButton(125, 108);

    // 顶部居中当前主题主角与名称
    this.renderThemeHeader(width / 2, 108, theme);

    const enabledMeta = GAME_META.filter((m) => ENABLED_GAMES.includes(m.id));
    const cardW = enabledMeta.length === 1 ? 480 : 420;
    const cardH = enabledMeta.length === 1 ? 420 : 390;
    const gap = 70;
    const totalW = enabledMeta.length * cardW + Math.max(0, enabledMeta.length - 1) * gap;
    const startX = (width - totalW) / 2 + cardW / 2;
    const cardY = 540;

    enabledMeta.forEach((meta, idx) => {
      const x = startX + idx * (cardW + gap);
      const btn = this.createGameCard(theme, meta, x, cardY, cardW, cardH);
      this.gameCards.push({ gameId: meta.id, button: btn });
    });
  }

  private createHomeButton(x: number, y: number): BigButton {
    const btn = new BigButton(this, {
      x,
      y,
      width: 150,
      height: 150,
      radius: 40,
      fillColor: 0xffffff,
      shadowColor: 0xcbd5e1,
      borderColor: 0x38bdf8,
      borderWidth: 6,
      onClick: () => this.scene.start(SCENE_KEYS.THEME_SELECT),
    });

    const house = this.add.graphics();
    house.fillStyle(0xff7043, 1);
    house.fillTriangle(0, -44, -44, -4, 44, -4);
    house.fillStyle(0xffe082, 1);
    house.fillRoundedRect(-30, -6, 60, 46, 8);
    house.fillStyle(0x8d6e63, 1);
    house.fillRoundedRect(-12, 12, 24, 28, 6);
    btn.add(house);
    return btn;
  }

  private renderThemeHeader(cx: number, cy: number, theme: ThemeConfig): void {
    const primary = Phaser.Display.Color.HexStringToColor(theme.palette.primary).color;
    const pill = this.add.graphics();
    pill.fillStyle(0xffffff, 0.94);
    pill.fillRoundedRect(cx - 240, cy - 50, 480, 100, 50);
    pill.lineStyle(5, primary, 1);
    pill.strokeRoundedRect(cx - 240, cy - 50, 480, 100, 50);

    const mascot = this.add.image(cx - 140, cy, `${theme.id}-mascot-idle`).setDisplaySize(96, 96);
    this.tweens.add({
      targets: mascot,
      y: cy - 8,
      duration: 1300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .text(cx + 42, cy, `${theme.name}乐园`, {
        fontFamily: FONT_UI,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#1e3a5f',
      })
      .setOrigin(0.5);
  }

  private createGameCard(
    theme: ThemeConfig,
    meta: (typeof GAME_META)[number],
    x: number,
    y: number,
    cardW: number,
    cardH: number,
  ): BigButton {
    const btn = new BigButton(this, {
      x,
      y,
      width: cardW,
      height: cardH,
      radius: 44,
      fillColor: 0xffffff,
      shadowColor: meta.shadow,
      borderColor: meta.color,
      borderWidth: 8,
      hoverAudioKey: `nav.game.${meta.id}`,
      onClick: () => this.launchGame(meta, theme.id),
    });

    if (meta.id === 'arith') {
      this.drawArithIcon(btn, theme);
    } else if (meta.id === 'compare') {
      this.drawCompareIcon(btn);
    } else {
      this.drawSequenceIcon(btn, theme);
    }

    const labelPill = this.add.graphics();
    labelPill.fillStyle(meta.color, 1);
    labelPill.fillRoundedRect(-150, 104, 300, 68, 34);

    const title = this.add
      .text(0, 138, meta.title, {
        fontFamily: FONT_UI,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    btn.add([labelPill, title]);
    return btn;
  }

  /** §3：加减法图标用“2 + 3”配两组小物件。 */
  private drawArithIcon(container: BigButton, theme: ThemeConfig): void {
    const itemA = theme.items[0];
    const itemB = theme.items[1 % theme.items.length];

    const eq = this.add
      .text(0, -104, '2 + 3', {
        fontFamily: FONT_NUMBER,
        fontSize: '76px',
        fontStyle: 'bold',
        color: '#1e3a5f',
      })
      .setOrigin(0.5);

    // 左边 2 个物件
    const left1 = this.add.image(-132, 4, `${theme.id}-item-${itemA.id}`).setDisplaySize(76, 76);
    const left2 = this.add.image(-64, 4, `${theme.id}-item-${itemA.id}`).setDisplaySize(76, 76);

    const plus = this.add
      .text(-4, 2, '+', {
        fontFamily: FONT_UI,
        fontSize: '56px',
        fontStyle: 'bold',
        color: '#fb923c',
      })
      .setOrigin(0.5);

    // 右边 3 个物件
    const right1 = this.add.image(62, -16, `${theme.id}-item-${itemB.id}`).setDisplaySize(68, 68);
    const right2 = this.add.image(132, -16, `${theme.id}-item-${itemB.id}`).setDisplaySize(68, 68);
    const right3 = this.add.image(97, 42, `${theme.id}-item-${itemB.id}`).setDisplaySize(68, 68);

    container.add([eq, left1, left2, plus, right1, right2, right3]);
  }

  private drawCompareIcon(container: BigButton): void {
    const g = this.add.graphics();
    g.fillStyle(0x64748b, 1);
    g.fillRoundedRect(-28, 34, 56, 22, 8);
    g.fillRoundedRect(-8, -56, 16, 94, 8);
    g.lineStyle(10, 0x475569, 1);
    g.beginPath();
    g.moveTo(-110, -28);
    g.lineTo(110, -56);
    g.strokePath();

    g.fillStyle(0xfb923c, 1);
    g.fillRoundedRect(-146, 6, 86, 18, 9);
    g.fillStyle(0xef4444, 1);
    g.fillCircle(-124, -14, 15);
    g.fillCircle(-98, -14, 15);
    g.fillCircle(-111, -38, 15);

    g.fillStyle(0x38bdf8, 1);
    g.fillRoundedRect(60, -24, 86, 18, 9);
    g.fillStyle(0x2563eb, 1);
    g.fillCircle(103, -44, 15);

    container.add(g);
  }

  private drawSequenceIcon(container: BigButton, theme: ThemeConfig): void {
    const xs = [-110, 0, 110];
    const labels = ['1', '2', '?'];
    xs.forEach((px, idx) => {
      const stone = this.add.image(px, -32, `${theme.id}-path`).setDisplaySize(96, 96);
      const txt = this.add
        .text(px, -34, labels[idx], {
          fontFamily: FONT_NUMBER,
          fontSize: '48px',
          fontStyle: 'bold',
          color: idx === 2 ? '#ea580c' : '#1e293b',
        })
        .setOrigin(0.5);
      container.add([stone, txt]);
    });
  }

  private launchGame(meta: (typeof GAME_META)[number], themeId: ThemeId): void {
    this.lastSelectedGame = meta.id;
    // v2.4：选玩法后先进闯关地图（§3.1）
    if (this.scene.manager.keys[meta.sceneKey]) {
      this.scene.start(SCENE_KEYS.MAP, { themeId, gameId: meta.id });
    }
  }
}
