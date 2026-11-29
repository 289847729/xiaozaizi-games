import Phaser from 'phaser';
import { AudioManager } from '../core/AudioManager';
import { EFFECT_DEPTH, waitMs } from './common';
import type { EffectContext, ThemeEffects } from './types';

/**
 * §8.5.2 小动物主题特效。
 * 只用程序绘制和本主题已有的物件、主角图片；音效复用已接入的 Kenney Interface Sounds（CC0）。
 * 防光敏：只有位移、缩放、旋转和淡出，没有闪烁、整屏闪白和镜头抖动。
 */

const FLOWER_COLORS = [0xf472b6, 0xfbbf24, 0xa78bfa, 0x60a5fa, 0xfb7185];
const HEART_COLORS = [0xf43f5e, 0xec4899, 0xfb7185];
const RAINBOW_COLORS = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0x6366f1, 0xa855f7];
const BALLOON_COLORS = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0xa855f7, 0xec4899];

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function makeFlower(scene: Phaser.Scene, x: number, y: number, r: number, color: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y }).setDepth(EFFECT_DEPTH);
  g.fillStyle(color, 1);
  for (let i = 0; i < 5; i++) {
    const a = (Math.PI * 2 * i) / 5;
    g.fillCircle(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.5);
  }
  g.fillStyle(0xfff7cc, 1);
  g.fillCircle(0, 0, r * 0.42);
  return g;
}

function makeHeart(scene: Phaser.Scene, x: number, y: number, size: number, color: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y }).setDepth(EFFECT_DEPTH);
  const r = size * 0.3;
  g.fillStyle(color, 1);
  g.fillCircle(-r, -r * 0.4, r);
  g.fillCircle(r, -r * 0.4, r);
  g.fillTriangle(-r * 2, -r * 0.15, r * 2, -r * 0.15, 0, size * 0.62);
  return g;
}

function makeBalloon(scene: Phaser.Scene, x: number, y: number, color: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y }).setDepth(EFFECT_DEPTH - 2);
  g.lineStyle(3, 0x64748b, 0.8);
  g.beginPath();
  g.moveTo(0, 46);
  g.lineTo(-6, 80);
  g.lineTo(4, 112);
  g.strokePath();
  g.fillStyle(color, 0.95);
  g.fillEllipse(0, 0, 76, 94);
  g.fillTriangle(-8, 50, 8, 50, 0, 40);
  g.fillStyle(0xffffff, 0.45);
  g.fillEllipse(-16, -20, 16, 26);
  return g;
}

/** 主角拍手：横向轻轻挤压 3 次（约 1 秒，每秒约 3 次，只是形变不是闪烁）。 */
function mascotClap(scene: Phaser.Scene, mascot: Phaser.GameObjects.Image | undefined): void {
  if (!mascot) return;
  const baseScaleX = mascot.scaleX;
  scene.tweens.add({
    targets: mascot,
    scaleX: baseScaleX * 0.86,
    duration: 170,
    yoyo: true,
    repeat: 2,
    ease: 'Sine.easeInOut',
    onComplete: () => {
      if (mascot.scene) mascot.scaleX = baseScaleX;
    },
  });
}

/** 一个小装饰（花或爱心）弹出、向上飘、淡出。 */
function floatUp(scene: Phaser.Scene, obj: Phaser.GameObjects.Graphics, rise: number, duration: number, delay: number): void {
  obj.setScale(0).setAlpha(1);
  scene.tweens.add({ targets: obj, scale: 1, duration: 220, delay, ease: 'Back.easeOut' });
  scene.tweens.add({
    targets: obj,
    y: obj.y - rise,
    x: obj.x + rand(-30, 30),
    duration,
    delay,
    ease: 'Sine.easeOut',
  });
  scene.tweens.add({
    targets: obj,
    alpha: 0,
    duration: 380,
    delay: delay + duration - 380,
    onComplete: () => obj.destroy(),
  });
}

export function createAnimalsEffects(ctx: EffectContext): ThemeEffects {
  const { theme } = ctx;

  const itemTextures = (): string[] => {
    const ids = ctx.getRoundItemIds?.() ?? [];
    const list = ids.length > 0 ? ids : theme.items.map((it) => it.id);
    return list.map((id) => `${theme.id}-item-${id}`);
  };

  return {
    /** 卡片位置冒出一串小花和爱心，轻轻飘起再淡出；熊猫拍手。约 1.1 秒。 */
    correct(scene, x, y) {
      for (let i = 0; i < 7; i++) {
        const px = x + rand(-100, 100);
        const py = y - 110 + rand(-10, 10);
        const obj =
          i % 2 === 0
            ? makeFlower(scene, px, py, rand(20, 28), FLOWER_COLORS[i % FLOWER_COLORS.length])
            : makeHeart(scene, px, py, rand(36, 46), HEART_COLORS[i % HEART_COLORS.length]);
        floatUp(scene, obj, rand(180, 240), 850, i * 35);
      }
      mascotClap(scene, ctx.mascot);
      return waitMs(scene, 1100);
    },

    /** 本关用的小动物从左右两侧各蹦出 3 只，跳两下再跑回去。约 2 秒。 */
    combo(scene) {
      const { width } = scene.scale;
      const textures = itemTextures();
      const audio = AudioManager.get(scene);
      audio.playSfx('sfx.star');
      for (let side = 0; side < 2; side++) {
        for (let i = 0; i < 3; i++) {
          const tex = textures[(side * 3 + i) % textures.length];
          const enterX = side === 0 ? -90 : width + 90;
          const targetX = side === 0 ? 100 + i * 110 : width - 100 - i * 110;
          const y = 560 + (i % 2) * 70;
          const img = scene.add.image(enterX, y, tex).setDisplaySize(120, 120).setDepth(EFFECT_DEPTH);
          if (side === 1) img.setFlipX(true);
          const delay = i * 90;
          scene.tweens.chain({
            targets: img,
            tweens: [
              { x: targetX, duration: 380, delay, ease: 'Back.easeOut' },
              { y: y - 70, duration: 200, yoyo: true, repeat: 1, ease: 'Sine.easeOut' },
              { x: enterX, duration: 380, ease: 'Sine.easeIn' },
            ],
            onComplete: () => img.destroy(),
          });
        }
      }
      return waitMs(scene, 2000);
    },

    /** 彩虹从左到右画出来，十几个气球从底部升起，熊猫在中间转圈。约 3.5 秒。 */
    perfect(scene) {
      const { width, height } = scene.scale;
      const rainbow = scene.add.graphics().setDepth(-5);
      const cx = width / 2;
      const cy = height + 20;
      const progress = { p: 0 };
      const draw = () => {
        rainbow.clear();
        RAINBOW_COLORS.forEach((color, idx) => {
          const r = 860 - idx * 26;
          rainbow.lineStyle(26, color, 0.85);
          rainbow.beginPath();
          rainbow.arc(cx, cy, r, Math.PI, Math.PI + Math.PI * progress.p, false);
          rainbow.strokePath();
        });
      };
      scene.tweens.add({ targets: progress, p: 1, duration: 1200, ease: 'Sine.easeInOut', onUpdate: draw });
      scene.tweens.add({ targets: rainbow, alpha: 0, duration: 500, delay: 2900, onComplete: () => rainbow.destroy() });

      for (let i = 0; i < 14; i++) {
        const bx = 120 + (i * (width - 240)) / 13 + rand(-30, 30);
        const balloon = makeBalloon(scene, bx, height + 120, BALLOON_COLORS[i % BALLOON_COLORS.length]);
        const delay = rand(0, 600);
        const duration = rand(2200, 2800);
        scene.tweens.add({ targets: balloon, y: -200, duration, delay, ease: 'Sine.easeIn', onComplete: () => balloon.destroy() });
        scene.tweens.add({ targets: balloon, x: bx + rand(-40, 40), duration: 700, delay, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
      }

      const m = ctx.mascot;
      if (m) {
        scene.tweens.add({ targets: m, angle: 360, duration: 900, delay: 400, ease: 'Sine.easeInOut', onComplete: () => m.setAngle(0) });
      }
      return waitMs(scene, 3500);
    },

    /** 几朵小花从熊猫身边冒出，熊猫鼓掌。约 1.5 秒。 */
    finished(scene) {
      const m = ctx.mascot;
      const mx = m?.x ?? scene.scale.width / 2;
      const my = m?.y ?? scene.scale.height / 2;
      for (let i = 0; i < 5; i++) {
        const a = Math.PI + (Math.PI * i) / 4; // 从左到右沿上半圈
        const flower = makeFlower(scene, mx + Math.cos(a) * 190, my + Math.sin(a) * 150, 24, FLOWER_COLORS[i]);
        flower.setScale(0);
        scene.tweens.add({ targets: flower, scale: 1, duration: 260, delay: i * 120, ease: 'Back.easeOut' });
        scene.tweens.add({ targets: flower, alpha: 0, duration: 300, delay: 1150, onComplete: () => flower.destroy() });
      }
      mascotClap(scene, m);
      return waitMs(scene, 1500);
    },
  };
}
