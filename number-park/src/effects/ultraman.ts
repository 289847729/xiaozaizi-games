import type Phaser from 'phaser';
import { AudioManager } from '../core/AudioManager';
import { EFFECT_DEPTH, itemTextures, makeStar, rand, waitMs } from './common';
import type { EffectContext, ThemeEffects } from './types';

/**
 * §8.5.2 奥特曼主题特效。只用用户自备的图片（主角、物件）和程序绘制的光效，不含任何官方素材。
 * 音效：sfx.beam、sfx.ring（Kenney Sci-Fi Sounds，CC0）。
 * 防光敏：光线和光环只做伸展、扩散、淡出；计时灯红 → 蓝只换一次颜色；没有闪烁。
 */

const BEAM_COLORS = [0x60a5fa, 0xf0abfc, 0xfde68a];

/** 一道彩色光线从 (x, y) 射向 (tx, ty)，末端炸开小火花。 */
function beam(scene: Phaser.Scene, x: number, y: number, tx: number, ty: number, duration: number): void {
  const len = Math.hypot(tx - x, ty - y);
  const angle = Math.atan2(ty - y, tx - x);
  BEAM_COLORS.forEach((color, i) => {
    const r = scene.add
      .rectangle(x, y, 1, 28 - i * 8, color, 0.9)
      .setOrigin(0, 0.5)
      .setRotation(angle)
      .setDepth(EFFECT_DEPTH + i);
    scene.tweens.add({ targets: r, width: len, duration, ease: 'Quad.easeOut' });
    scene.tweens.add({ targets: r, alpha: 0, duration: 300, delay: duration + 150, onComplete: () => r.destroy() });
  });
  scene.time.delayedCall(duration, () => {
    for (let i = 0; i < 10; i++) {
      const a = rand(0, Math.PI * 2);
      const spark = scene.add.circle(tx, ty, rand(6, 11), BEAM_COLORS[i % 3], 1).setDepth(EFFECT_DEPTH + 3);
      scene.tweens.add({ targets: spark, x: tx + Math.cos(a) * 90, y: ty + Math.sin(a) * 90, alpha: 0, duration: 500, onComplete: () => spark.destroy() });
    }
  });
}

/** 一圈光环从 (x, y) 扩散淡出。 */
function ring(scene: Phaser.Scene, x: number, y: number, color: number, from: number, to: number, duration: number, delay = 0): void {
  const c = scene.add.circle(x, y, from).setStrokeStyle(12, color, 0.9).setDepth(EFFECT_DEPTH);
  scene.tweens.add({ targets: c, radius: to, alpha: 0, duration, delay, ease: 'Quad.easeOut', onComplete: () => c.destroy() });
}

export function createUltramanEffects(ctx: EffectContext): ThemeEffects {
  return {
    /** 一道彩色光线从卡片射向画面边缘，末端炸开小火花。约 1.1 秒。 */
    correct(scene, x, y) {
      AudioManager.get(scene).playSfx('sfx.beam');
      const tx = x < scene.scale.width / 2 ? 40 : scene.scale.width - 40;
      beam(scene, x, y - 60, tx, 140, 450);
      return waitMs(scene, 1100);
    },

    /** 胸口计时灯样式的圆灯由红变蓝，周围一圈光环扩散。约 2 秒。 */
    combo(scene) {
      const { width } = scene.scale;
      const cx = width / 2;
      const cy = 300;
      AudioManager.get(scene).playSfx('sfx.ring');
      const outer = scene.add.circle(cx, cy, 90, 0xe5e7eb, 1).setStrokeStyle(10, 0x94a3b8).setDepth(EFFECT_DEPTH);
      const lamp = scene.add.circle(cx, cy, 64, 0xef4444, 1).setDepth(EFFECT_DEPTH + 1);
      for (const o of [outer, lamp]) {
        o.setScale(0);
        scene.tweens.add({ targets: o, scale: 1, duration: 260, ease: 'Back.easeOut' });
      }
      scene.time.delayedCall(700, () => {
        lamp.setFillStyle(0x3b82f6, 1);
        ring(scene, cx, cy, 0x60a5fa, 90, 420, 900);
      });
      scene.tweens.add({ targets: [outer, lamp], alpha: 0, duration: 300, delay: 1650, onComplete: () => { outer.destroy(); lamp.destroy(); } });
      return waitMs(scene, 2000);
    },

    /** 光线把怪兽（物件第 3、4 个）“变成”一大把星星，奥特曼图片从下往上飞过画面。约 3.6 秒。 */
    perfect(scene) {
      const { width, height } = scene.scale;
      const textures = itemTextures(ctx);
      const monsterTex = textures[2] ?? textures[0];
      const mx = width - 420;
      const my = height / 2 - 40;
      const monster = scene.add.image(mx, my, monsterTex).setDisplaySize(300, 300).setDepth(EFFECT_DEPTH - 1);
      monster.setAlpha(0);
      scene.tweens.add({ targets: monster, alpha: 1, duration: 300 });
      scene.time.delayedCall(500, () => {
        AudioManager.get(scene).playSfx('sfx.beam');
        beam(scene, 260, height - 260, mx, my, 450);
      });
      scene.time.delayedCall(1000, () => {
        scene.tweens.add({ targets: monster, scale: 0, alpha: 0, duration: 300, onComplete: () => monster.destroy() });
        for (let i = 0; i < 24; i++) {
          const s = makeStar(scene, mx, my, rand(14, 24), 0xfacc15);
          scene.tweens.add({ targets: s, x: rand(60, width - 60), y: rand(60, height - 60), angle: rand(-360, 360), duration: 1100, ease: 'Quad.easeOut' });
          scene.tweens.add({ targets: s, alpha: 0, duration: 400, delay: 1500, onComplete: () => s.destroy() });
        }
      });
      const hero = scene.add.image(width / 2, height + 220, `${ctx.theme.id}-mascot-happy`).setDisplaySize(320, 320).setDepth(EFFECT_DEPTH + 2);
      scene.tweens.add({ targets: hero, y: -260, duration: 1500, delay: 1700, ease: 'Sine.easeIn', onComplete: () => hero.destroy() });
      return waitMs(scene, 3600);
    },

    /** 一圈蓝色光环从奥特曼主角身上扩散。约 1.3 秒。 */
    finished(scene) {
      const m = ctx.mascot;
      const mx = m?.x ?? scene.scale.width / 2;
      const my = m?.y ?? scene.scale.height / 2;
      AudioManager.get(scene).playSfx('sfx.ring');
      ring(scene, mx, my, 0x60a5fa, 80, 320, 900);
      ring(scene, mx, my, 0x93c5fd, 60, 260, 900, 250);
      return waitMs(scene, 1300);
    },
  };
}
