import Phaser from 'phaser';
import { FONT_NUMBER, FONT_UI, REGISTRY_KEYS, SCENE_KEYS } from '../config';
import type { GameId } from '../games/types';
import type { ThemeRegistry } from '../core/ThemeRegistry';
import type { ThemeConfig, ThemeId } from '../themes/types';
import { BigButton } from '../ui/BigButton';
import { NumberCard } from '../ui/NumberCard';

export interface GameSelectData {
  themeId?: ThemeId;
}

export interface GameCardRef {
  gameId: GameId;
  button: BigButton;
}

const GAME_META: Array<{ id: GameId; title: string; sceneKey: string; color: number; shadow: number }> = [
  { id: 'count', title: '数一数', sceneKey: SCENE_KEYS.COUNT, color: 0x38bdf8, shadow: 0x0284c7 },
  { id: 'compare', title: '比一比', sceneKey: SCENE_KEYS.COMPARE, color: 0xfb923c, shadow: 0xea580c },
  { id: 'sequence', title: '数字接龙', sceneKey: SCENE_KEYS.SEQUENCE, color: 0x4ade80, shadow: 0x16a34a },
];

/** 选玩法页：3 张大玩法卡（含直观图标与悬停语音）、小房子返回按钮与悬停数字卡试听条。 */
export class GameSelectScene extends Phaser.Scene {
  public homeButton?: BigButton;
  public gameCards: GameCardRef[] = [];
  public demoNumberCards: NumberCard[] = [];
  public lastSelectedGame?: GameId;

  private toastText?: Phaser.GameObjects.Container;

  constructor() {
    super(SCENE_KEYS.GAME_SELECT);
  }

  create(data?: GameSelectData): void {
    this.gameCards = [];
    this.demoNumberCards = [];
    this.lastSelectedGame = undefined;

    const { width, height } = this.scale;
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    const theme = (data?.themeId && themes.getTheme(data.themeId)) || themes.getDefaultTheme();

    this.add.image(width / 2, height / 2, `${theme.id}-bg`).setDisplaySize(width, height);

    // 左上角“小房子”返回按钮（≥ 140×140）
    this.homeButton = this.createHomeButton(125, 108);

    // 顶部居中当前主题主角与名称
    this.renderThemeHeader(width / 2, 108, theme);

    // 中部 3 张玩法卡（420×370，间距 70px）
    const cardW = 420;
    const cardH = 370;
    const gap = 70;
    const totalW = 3 * cardW + 2 * gap;
    const startX = (width - totalW) / 2 + cardW / 2;
    const cardY = 470;

    GAME_META.forEach((meta, idx) => {
      const x = startX + idx * (cardW + gap);
      const btn = this.createGameCard(theme, meta, x, cardY, cardW, cardH);
      this.gameCards.push({ gameId: meta.id, button: btn });
    });

    // 底部悬停读数字演示卡（1~5，160×160，间距 48px，≥96px 数字字体）
    this.renderNumberPreviewStrip(theme, width / 2, 865);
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
    // 屋顶
    house.fillStyle(0xff7043, 1);
    house.fillTriangle(0, -44, -44, -4, 44, -4);
    // 墙体
    house.fillStyle(0xffe082, 1);
    house.fillRoundedRect(-30, -6, 60, 46, 8);
    // 门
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

    if (meta.id === 'count') {
      this.drawCountIcon(btn, theme);
    } else if (meta.id === 'compare') {
      this.drawCompareIcon(btn);
    } else {
      this.drawSequenceIcon(btn, theme);
    }

    const labelPill = this.add.graphics();
    labelPill.fillStyle(meta.color, 1);
    labelPill.fillRoundedRect(-140, 96, 280, 64, 32);

    const title = this.add
      .text(0, 128, meta.title, {
        fontFamily: FONT_UI,
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    btn.add([labelPill, title]);
    return btn;
  }

  private drawCountIcon(container: BigButton, theme: ThemeConfig): void {
    const items = theme.items.slice(0, 3);
    const positions = [
      { x: -95, y: -42 },
      { x: 0, y: -62 },
      { x: 95, y: -42 },
    ];
    positions.forEach((p, idx) => {
      const item = items[idx % items.length];
      const sp = this.add.image(p.x, p.y, `${theme.id}-item-${item.id}`).setDisplaySize(90, 90);
      const badgeBg = this.add.circle(p.x + 28, p.y - 36, 18, 0xff9f1c);
      const badgeNum = this.add
        .text(p.x + 28, p.y - 36, String(idx + 1), {
          fontFamily: FONT_NUMBER,
          fontSize: '24px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      container.add([sp, badgeBg, badgeNum]);
    });

    // 卡通小手掌+竖起食指，表示“点一点数一数”
    const hand = this.add.graphics();
    hand.fillStyle(0xffe0b2, 1);
    hand.lineStyle(4, 0xd97706, 0.9);
    // 手腕与手掌
    hand.fillRoundedRect(-18, 28, 36, 30, 12);
    hand.strokeRoundedRect(-18, 28, 36, 30, 12);
    // 竖起指着上面动物的食指
    hand.fillRoundedRect(-14, -4, 16, 40, 8);
    hand.strokeRoundedRect(-14, -4, 16, 40, 8);
    // 弯曲的其余手指
    hand.fillRoundedRect(2, 14, 14, 20, 7);
    hand.strokeRoundedRect(2, 14, 14, 20, 7);
    hand.fillRoundedRect(14, 18, 12, 16, 6);
    hand.strokeRoundedRect(14, 18, 12, 16, 6);
    container.add(hand);
  }

  private drawCompareIcon(container: BigButton): void {
    const g = this.add.graphics();
    // 天平底座与横梁
    g.fillStyle(0x64748b, 1);
    g.fillRoundedRect(-28, 34, 56, 22, 8);
    g.fillRoundedRect(-8, -56, 16, 94, 8);
    g.lineStyle(10, 0x475569, 1);
    g.beginPath();
    g.moveTo(-110, -28);
    g.lineTo(110, -56);
    g.strokePath();

    // 左托盘（多：3 个球）
    g.fillStyle(0xfb923c, 1);
    g.fillRoundedRect(-146, 6, 86, 18, 9);
    g.fillStyle(0xef4444, 1);
    g.fillCircle(-124, -14, 15);
    g.fillCircle(-98, -14, 15);
    g.fillCircle(-111, -38, 15);

    // 右托盘（少：1 个球）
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

  private renderNumberPreviewStrip(theme: ThemeConfig, cx: number, cy: number): void {
    const primary = Phaser.Display.Color.HexStringToColor(theme.palette.primary).color;
    this.add
      .text(cx, cy - 115, '悬停数字卡听读音', {
        fontFamily: FONT_UI,
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#334155',
      })
      .setOrigin(0.5);

    const cardSize = 160;
    const gap = 48;
    const totalW = 5 * cardSize + 4 * gap;
    const startX = cx - totalW / 2 + cardSize / 2;

    for (let n = 1; n <= 5; n++) {
      const card = new NumberCard(this, {
        x: startX + (n - 1) * (cardSize + gap),
        y: cy,
        value: n,
        width: cardSize,
        height: cardSize,
        accentColor: primary,
        onSelect: () => {
          card.setState('selected');
          this.time.delayedCall(350, () => {
            if (card.scene) card.setState('normal');
          });
        },
      });
      this.demoNumberCards.push(card);
    }
  }

  private launchGame(meta: (typeof GAME_META)[number], themeId: ThemeId): void {
    this.lastSelectedGame = meta.id;
    const registered = this.scene.manager.keys[meta.sceneKey];
    if (registered) {
      this.scene.start(meta.sceneKey, { themeId });
      return;
    }

    this.showFriendlyNotice(`${meta.title} 玩法将在下一阶段开放`);
  }

  private showFriendlyNotice(message: string): void {
    this.toastText?.destroy();
    const { width } = this.scale;
    const container = this.add.container(width / 2, 215).setDepth(300);

    const bg = this.add.graphics();
    bg.fillStyle(0x1e293b, 0.88);
    bg.fillRoundedRect(-280, -34, 560, 68, 34);

    const txt = this.add
      .text(0, 0, message, {
        fontFamily: FONT_UI,
        fontSize: '32px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    container.add([bg, txt]);
    this.toastText = container;

    this.time.delayedCall(1800, () => {
      if (this.toastText === container) {
        container.destroy();
        this.toastText = undefined;
      }
    });
  }
}
