import Phaser from 'phaser';
import { FONT_NUMBER, MIN_HIT_SIZE } from '../../config';
import { AudioManager } from '../../core/AudioManager';

export interface ItemSlot {
  x: number;
  y: number;
  hitSize: number;
  spriteSize: number;
}

export interface ItemRef {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  badgeBg: Phaser.GameObjects.Arc;
  badgeText: Phaser.GameObjects.Text;
  ring: Phaser.GameObjects.Graphics;
  dashedBox: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  hitSize: number;
  spriteSize: number;
  counted: boolean;
  order: number;
  removed: boolean;
}

export interface AdditionPictureLayout {
  leftSlots: ItemSlot[];
  rightSlots: ItemSlot[];
  plusPos: { x: number; y: number };
}

export interface SubtractionPictureLayout {
  slots: ItemSlot[];
}

/** 计算加减法有图模式（L1~L2 加法）的左右两组布局：每行最多 5 个，确保热区 ≥ 140 且净间距 ≥ 40px。 */
export function computeAdditionPictureLayout(a: number, b: number): AdditionPictureLayout {
  const colsA = Math.min(a, 5);
  const colsB = Math.min(b, 5);
  const maxCols = Math.max(colsA, colsB);

  let hitSize = Math.max(MIN_HIT_SIZE, 168);
  let spriteSize = 148;
  let colStep = 212;
  let rowStep = 212;

  if (maxCols === 4) {
    hitSize = 152;
    spriteSize = 132;
    colStep = 196;
    rowStep = 196;
  } else if (maxCols >= 5) {
    hitSize = 140;
    spriteSize = 120;
    colStep = 180;
    rowStep = 184;
  }

  const buildGroup = (count: number, centerX: number): ItemSlot[] => {
    const cols = Math.min(count, 5);
    const rows = Math.ceil(count / 5);
    const startX = centerX - ((cols - 1) * colStep) / 2;
    const startY = rows === 1 ? 520 : 520 - rowStep / 2;
    const slots: ItemSlot[] = [];
    for (let i = 0; i < count; i++) {
      const r = Math.floor(i / 5);
      const c = i % 5;
      slots.push({
        x: startX + c * colStep,
        y: startY + r * rowStep,
        hitSize,
        spriteSize,
      });
    }
    return slots;
  };

  return {
    leftSlots: buildGroup(a, 470),
    rightSlots: buildGroup(b, 1450),
    plusPos: { x: 960, y: 520 },
  };
}

/** 计算加减法有图模式（L3 减法）的布局：每行最多 5 个，确保热区 ≥ 140 且净间距 ≥ 40px。 */
export function computeSubtractionPictureLayout(a: number): SubtractionPictureLayout {
  const slots: ItemSlot[] = [];
  if (a <= 5) {
    const hitSize = 176;
    const spriteSize = 156;
    const colStep = 236;
    const startX = 960 - ((a - 1) * colStep) / 2;
    for (let i = 0; i < a; i++) {
      slots.push({ x: startX + i * colStep, y: 520, hitSize, spriteSize });
    }
    return { slots };
  }

  const hitSize = 152;
  const spriteSize = 132;
  const colStep = 204;
  const rowStep = 196;
  const startX = 960 - 2 * colStep;
  const topY = 520 - rowStep / 2;
  const bottomY = 520 + rowStep / 2;

  for (let i = 0; i < a; i++) {
    const r = Math.floor(i / 5);
    const c = i % 5;
    slots.push({
      x: startX + c * colStep,
      y: r === 0 ? topY : bottomY,
      hitSize,
      spriteSize,
    });
  }
  return { slots };
}

/** 绘制圆角虚线框（用于减法“跑走后留下的原位虚线框”）。 */
export function drawDashedRoundedRect(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: number,
  lineWidth = 4,
): void {
  g.clear();
  g.lineStyle(lineWidth, color, 0.9);

  const dash = 12;
  const gap = 9;
  const drawDashedLine = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len <= 0) return;
    const ux = dx / len;
    const uy = dy / len;
    let pos = 0;
    while (pos < len) {
      const end = Math.min(len, pos + dash);
      g.beginPath();
      g.moveTo(x1 + ux * pos, y1 + uy * pos);
      g.lineTo(x1 + ux * end, y1 + uy * end);
      g.strokePath();
      pos += dash + gap;
    }
  };

  const cr = Math.min(r, w / 2, h / 2);
  drawDashedLine(x + cr, y, x + w - cr, y);
  drawDashedLine(x + w, y + cr, x + w, y + h - cr);
  drawDashedLine(x + w - cr, y + h, x + cr, y + h);
  drawDashedLine(x, y + h - cr, x, y + cr);

  // 四个圆角用小短弧描边以保持视觉连贯
  const corners = [
    { cx: x + w - cr, cy: y + cr, start: -Math.PI / 2, end: 0 },
    { cx: x + w - cr, cy: y + h - cr, start: 0, end: Math.PI / 2 },
    { cx: x + cr, cy: y + h - cr, start: Math.PI / 2, end: Math.PI },
    { cx: x + cr, cy: y + cr, start: Math.PI, end: Math.PI * 1.5 },
  ];
  for (const c of corners) {
    g.beginPath();
    g.arc(c.cx, c.cy, cr, c.start, c.end, false);
    g.strokePath();
  }
}

export interface ItemGroupCallbacks {
  canInteract: () => boolean;
  getNextOrder: () => number;
  onCounted?: (item: ItemRef, order: number) => void;
}

/** 共享可点数物件组：支持逐个点击跳动+角标+读数、不能重复计数、入场与跑走虚线框动画。 */
export class ItemGroup {
  public readonly items: ItemRef[];
  private readonly scene: Phaser.Scene;
  private readonly callbacks: ItemGroupCallbacks;

  constructor(
    scene: Phaser.Scene,
    parentLayer: Phaser.GameObjects.Container,
    textureKey: string,
    slots: readonly ItemSlot[],
    callbacks: ItemGroupCallbacks,
  ) {
    this.scene = scene;
    this.callbacks = callbacks;

    this.items = slots.map((slot) => {
      const container = scene.add.container(slot.x, slot.y);

      const ring = scene.add.graphics();
      ring.lineStyle(5, 0x4ade80, 0.9);
      ring.fillStyle(0xecfdf5, 0.85);
      ring.fillCircle(0, 0, slot.spriteSize * 0.56);
      ring.strokeCircle(0, 0, slot.spriteSize * 0.56);
      ring.setVisible(false);

      const boxSize = slot.spriteSize + 14;
      const dashedBox = scene.add.graphics().setVisible(false);
      drawDashedRoundedRect(
        dashedBox,
        -boxSize / 2,
        -boxSize / 2,
        boxSize,
        boxSize,
        22,
        0x94a3b8,
        4,
      );

      const sprite = scene.add.image(0, 4, textureKey).setDisplaySize(slot.spriteSize, slot.spriteSize);
      const badgeOffsetY = -slot.spriteSize * 0.48;
      const badgeBg = scene.add
        .circle(slot.spriteSize * 0.34, badgeOffsetY, 24, 0xff9f1c)
        .setStrokeStyle(4, 0xffffff)
        .setVisible(false);
      const badgeText = scene.add
        .text(slot.spriteSize * 0.34, badgeOffsetY - 1, '', {
          fontFamily: FONT_NUMBER,
          fontSize: '28px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5)
        .setVisible(false);

      container.add([ring, dashedBox, sprite, badgeBg, badgeText]);
      container.setSize(slot.hitSize, slot.hitSize);
      container.setInteractive({ useHandCursor: true });

      const itemRef: ItemRef = {
        container,
        sprite,
        badgeBg,
        badgeText,
        ring,
        dashedBox,
        x: slot.x,
        y: slot.y,
        hitSize: slot.hitSize,
        spriteSize: slot.spriteSize,
        counted: false,
        order: 0,
        removed: false,
      };

      container.on('pointerdown', () => this.handleItemClick(itemRef));
      parentLayer.add(container);
      return itemRef;
    });
  }

  private handleItemClick(item: ItemRef): void {
    if (item.removed || !this.callbacks.canInteract()) return;

    const audio = AudioManager.get(this.scene);
    if (item.counted) {
      audio.playSfx('sfx.click');
      this.scene.tweens.killTweensOf(item.container);
      item.container.x = item.x;
      this.scene.tweens.add({
        targets: item.container,
        x: { from: item.x - 8, to: item.x + 8 },
        duration: 65,
        yoyo: true,
        repeat: 1,
        onComplete: () => {
          item.container.x = item.x;
        },
      });
      return;
    }

    const order = this.callbacks.getNextOrder();
    item.counted = true;
    item.order = order;

    item.ring.setVisible(true);
    item.badgeBg.setVisible(true);
    item.badgeText.setText(String(order)).setVisible(true);

    this.bounceItem(item, 22, 1.08, 105);
    audio.speakNumber(order);
    this.callbacks.onCounted?.(item, order);
  }

  public bounceItem(item: ItemRef, lift = 22, peakScale = 1.08, duration = 110): void {
    this.scene.tweens.killTweensOf(item.container);
    item.container.setPosition(item.x, item.y);
    item.container.setScale(1);
    this.scene.tweens.add({
      targets: item.container,
      y: item.y - lift,
      scale: peakScale,
      duration,
      yoyo: true,
      ease: 'Back.easeOut',
      onComplete: () => {
        item.container.setPosition(item.x, item.y);
        item.container.setScale(1);
      },
    });
  }

  public showStepCount(index: number, order: number, badgeColor = 0xff9f1c): void {
    const item = this.items[index];
    if (!item || item.removed) return;
    item.counted = true;
    item.order = order;
    item.ring.setVisible(true);
    item.badgeBg.setFillStyle(badgeColor).setVisible(true);
    item.badgeText.setText(String(order)).setVisible(true);
    this.bounceItem(item, 24, 1.1, 130);
  }

  public resetCounts(): void {
    for (const item of this.items) {
      item.counted = false;
      item.order = 0;
      item.ring.setVisible(false);
      item.badgeBg.setVisible(false);
      item.badgeText.setVisible(false);
    }
  }

  /** 加法入场：从指定水平偏移跳入原位。 */
  public animateSlideIn(fromOffsetX = 480, duration = 420, onComplete?: () => void): void {
    if (this.items.length === 0) {
      onComplete?.();
      return;
    }
    let finished = 0;
    this.items.forEach((item, idx) => {
      item.container.setPosition(item.x + fromOffsetX, item.y - 30);
      item.container.setAlpha(0);
      this.scene.tweens.add({
        targets: item.container,
        x: item.x,
        y: item.y,
        alpha: 1,
        delay: idx * 55,
        duration,
        ease: 'Back.easeOut',
        onComplete: () => {
          item.container.setPosition(item.x, item.y);
          item.container.setAlpha(1);
          finished += 1;
          if (finished >= this.items.length) {
            onComplete?.();
          }
        },
      });
    });
  }

  /** 减法跑走：指定索引的物件先跑到画面边缘再回到原位，变为半透明 + 虚线框。 */
  public animateRunAwayToGhost(
    indices: readonly number[],
    edgeX = 1980,
    onComplete?: () => void,
  ): void {
    const targets = indices
      .map((i) => this.items[i])
      .filter((it): it is ItemRef => Boolean(it));

    if (targets.length === 0) {
      onComplete?.();
      return;
    }

    let finished = 0;
    targets.forEach((item, idx) => {
      item.removed = true;
      if (item.container.input) {
        item.container.input.enabled = false;
      }

      this.scene.tweens.add({
        targets: item.container,
        x: edgeX,
        y: item.y - 48,
        alpha: 0.75,
        delay: idx * 70,
        duration: 360,
        ease: 'Sine.easeIn',
        onComplete: () => {
          if (!this.scene.scene.isActive() || !item.container.scene) return;
          item.sprite.setAlpha(0.32);
          item.dashedBox.setVisible(true);
          item.container.setAlpha(1);
          this.scene.tweens.add({
            targets: item.container,
            x: item.x,
            y: item.y,
            duration: 280,
            ease: 'Cubic.easeOut',
            onComplete: () => {
              item.container.setPosition(item.x, item.y);
              finished += 1;
              if (finished >= targets.length) {
                onComplete?.();
              }
            },
          });
        },
      });
    });
  }

  /** 示范“数剩下的”时把已跑走的虚线物件淡出，突出剩下物件。 */
  public fadeOutRemoved(duration = 280, onComplete?: () => void): void {
    const removedItems = this.items.filter((it) => it.removed);
    if (removedItems.length === 0) {
      onComplete?.();
      return;
    }
    let finished = 0;
    for (const item of removedItems) {
      this.scene.tweens.add({
        targets: item.container,
        alpha: 0,
        duration,
        ease: 'Sine.easeOut',
        onComplete: () => {
          item.container.setVisible(false);
          finished += 1;
          if (finished >= removedItems.length) {
            onComplete?.();
          }
        },
      });
    }
  }

  public getActiveItems(): ItemRef[] {
    return this.items.filter((it) => !it.removed);
  }

  public getBoundsCenterTop(): { x: number; y: number } {
    if (this.items.length === 0) return { x: 470, y: 360 };
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    for (const it of this.items) {
      minX = Math.min(minX, it.x);
      maxX = Math.max(maxX, it.x);
      minY = Math.min(minY, it.y - it.spriteSize / 2);
    }
    return { x: (minX + maxX) / 2, y: minY };
  }
}
