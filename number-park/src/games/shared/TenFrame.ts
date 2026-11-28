import Phaser from 'phaser';
import { FONT_NUMBER, MIN_HIT_SIZE } from '../../config';
import type { ItemSlot } from './ItemGroup';

export interface TenFrameMeta {
  topRowY: number;
  bottomRowY: number;
  cellSize: number;
  colXs: number[];
}

export interface TenFrameLayoutResult {
  topSlots: ItemSlot[];
  bottomSlots: ItemSlot[];
  slots: ItemSlot[];
  meta: TenFrameMeta;
}

/** 计算十格框布局：上排 10 格 + 下排余数，热区 140×140、横向净间距 40px、纵向净间距 55px。 */
export function computeTenFrameLayout(
  topCount: number,
  bottomCount: number,
): TenFrameLayoutResult {
  const cellSize = Math.max(MIN_HIT_SIZE, 140);
  const colStep = 180; // 净间距 40px >= 40px
  const topRowY = 430;
  const bottomRowY = 625; // 垂直中心距 195px，净间距 55px >= 40px
  const colXs = Array.from({ length: 10 }, (_, c) => 150 + c * colStep);
  const spriteSize = 112;

  const clampedTop = Math.max(0, Math.min(10, topCount));
  const clampedBottom = Math.max(0, Math.min(10, bottomCount));

  const topSlots: ItemSlot[] = [];
  for (let c = 0; c < clampedTop; c++) {
    topSlots.push({ x: colXs[c], y: topRowY, hitSize: cellSize, spriteSize });
  }

  const bottomSlots: ItemSlot[] = [];
  for (let c = 0; c < clampedBottom; c++) {
    bottomSlots.push({ x: colXs[c], y: bottomRowY, hitSize: cellSize, spriteSize });
  }

  return {
    topSlots,
    bottomSlots,
    slots: [...topSlots, ...bottomSlots],
    meta: { topRowY, bottomRowY, cellSize, colXs },
  };
}

/** 共享十格框视图组件：绘制上排整十金框、下排余数蓝框及“10”标签。 */
export class TenFrame {
  public readonly meta: TenFrameMeta;
  private readonly scene: Phaser.Scene;
  private readonly layer: Phaser.GameObjects.Container;
  private readonly frameGraphics: Phaser.GameObjects.Graphics;
  private readonly topPulseGraphics: Phaser.GameObjects.Graphics;
  private readonly tenPill: Phaser.GameObjects.Graphics;
  private readonly tenLabel: Phaser.GameObjects.Text;
  private bottomFilledCount: number;

  constructor(
    scene: Phaser.Scene,
    parentLayer: Phaser.GameObjects.Container,
    meta: TenFrameMeta,
    bottomFilledCount: number,
  ) {
    this.scene = scene;
    this.meta = meta;
    this.bottomFilledCount = bottomFilledCount;
    this.layer = scene.add.container(0, 0);
    this.frameGraphics = scene.add.graphics();
    this.topPulseGraphics = scene.add.graphics().setAlpha(0);

    this.tenPill = scene.add.graphics();
    this.tenPill.fillStyle(0xf59e0b, 1);
    this.tenPill.fillRoundedRect(88, 306, 90, 36, 18);
    this.tenLabel = scene.add
      .text(133, 324, '10', {
        fontFamily: FONT_NUMBER,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    this.drawFrame();
    this.layer.add([this.frameGraphics, this.topPulseGraphics, this.tenPill, this.tenLabel]);
    parentLayer.add(this.layer);
  }

  private drawFrame(): void {
    const { topRowY, bottomRowY, cellSize, colXs } = this.meta;
    const frameLeft = colXs[0] - cellSize / 2 - 16;
    const frameWidth = colXs[colXs.length - 1] - colXs[0] + cellSize + 32;
    const frameHeight = cellSize + 28;

    const g = this.frameGraphics;
    g.clear();

    // 柔和外背板
    g.fillStyle(0xffffff, 0.88);
    g.fillRoundedRect(46, 304, 1828, 434, 40);
    g.lineStyle(5, 0xbae6fd, 1);
    g.strokeRoundedRect(46, 304, 1828, 434, 40);

    // 上排：整十框（暖金色）
    g.fillStyle(0xfffbeb, 0.96);
    g.fillRoundedRect(frameLeft, topRowY - frameHeight / 2, frameWidth, frameHeight, 26);
    g.lineStyle(4, 0xf59e0b, 0.9);
    g.strokeRoundedRect(frameLeft, topRowY - frameHeight / 2, frameWidth, frameHeight, 26);

    // 下排：余数框（浅蓝色）
    g.fillStyle(0xf0f9ff, 0.96);
    g.fillRoundedRect(frameLeft, bottomRowY - frameHeight / 2, frameWidth, frameHeight, 26);
    g.lineStyle(4, 0x38bdf8, 0.9);
    g.strokeRoundedRect(frameLeft, bottomRowY - frameHeight / 2, frameWidth, frameHeight, 26);

    for (let c = 0; c < colXs.length; c++) {
      const cx = colXs[c];
      // 上排 10 格
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(cx - cellSize / 2, topRowY - cellSize / 2, cellSize, cellSize, 22);
      g.lineStyle(3, 0xfbbf24, 0.85);
      g.strokeRoundedRect(cx - cellSize / 2, topRowY - cellSize / 2, cellSize, cellSize, 22);

      // 下排 10 格
      const filled = c < this.bottomFilledCount;
      g.fillStyle(0xffffff, filled ? 1 : 0.65);
      g.fillRoundedRect(cx - cellSize / 2, bottomRowY - cellSize / 2, cellSize, cellSize, 22);
      g.lineStyle(3, filled ? 0x38bdf8 : 0xcbd5e1, filled ? 0.9 : 0.8);
      g.strokeRoundedRect(cx - cellSize / 2, bottomRowY - cellSize / 2, cellSize, cellSize, 22);
    }

    // 上排强调光圈（用于示范）
    this.topPulseGraphics.clear();
    this.topPulseGraphics.lineStyle(8, 0xf59e0b, 1);
    this.topPulseGraphics.strokeRoundedRect(
      frameLeft - 6,
      topRowY - frameHeight / 2 - 6,
      frameWidth + 12,
      frameHeight + 12,
      30,
    );
  }

  public redrawBottomHighlight(filledCount: number): void {
    this.bottomFilledCount = filledCount;
    this.drawFrame();
  }

  public highlightTopTen(): void {
    this.scene.tweens.killTweensOf(this.topPulseGraphics);
    this.topPulseGraphics.setAlpha(0);
    this.scene.tweens.add({
      targets: this.topPulseGraphics,
      alpha: { from: 0.2, to: 1 },
      duration: 320,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        if (this.topPulseGraphics.scene) {
          this.topPulseGraphics.setAlpha(0);
        }
      },
    });
  }
}
