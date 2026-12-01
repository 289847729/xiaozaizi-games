import type Phaser from 'phaser';
import { AudioManager } from '../core/AudioManager';
import { CONFETTI_COLORS, EFFECT_DEPTH, makeStar, mascotHappyJump, rand, waitMs } from './common';
import type { EffectContext, ThemeEffects } from './types';

/**
 * §8.5.2 太空主题特效。程序绘制 + 本主题物件图片（火箭、土星）。
 * 音效：sfx.rocket（Kenney Sci-Fi Sounds，CC0）、sfx.star（已接入）。
 * 防光敏：烟花逐朵绽放、每朵只放大淡出一次，相邻两朵间隔 ≥ 350ms（每秒 < 3 次），没有整屏闪白。
 */

const STAR_COLORS = [0xfacc15, 0xfde68a, 0x93c5fd, 0xf9a8d4, 0xa7f3d0];

/** 一圈小星星从 (x, y) 向外炸开。 */
function starRing(scene: Phaser.Scene, x: number, y: number, count: number, radius: number, duration: number): void {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    const s = makeStar(scene, x, y, rand(12, 18), STAR_COLORS[i % STAR_COLORS.length]);
    s.setScale(0.3);
    scene.tweens.add({
      targets: s,
      x: x + Math.cos(a) * radius,
      y: y + Math.sin(a) * radius,
      scale: 1,
      angle: 180,
      duration,
      ease: 'Quad.easeOut',
    });
    scene.tweens.add({ targets: s, alpha: 0, duration: 300, delay: duration - 200, onComplete: () => s.destroy() });
  }
}

/** 一颗流星从左上划到右上方。 */
function shootingStar(scene: Phaser.Scene, delay: number): void {
  const { width } = scene.scale;
  const head = makeStar(scene, -40, 150, 22, 0xfde68a);
  const tail = scene.add.rectangle(-40, 150, 10, 6, 0xfef3c7, 0.8).setOrigin(1, 0.5).setDepth(EFFECT_DEPTH - 1);
  scene.tweens.add({ targets: head, x: width + 60, y: 60, duration: 900, delay, ease: 'Sine.easeIn', onComplete: () => head.destroy() });
  scene.tweens.add({ targets: tail, x: width + 60, y: 60, width: 260, angle: -3, duration: 900, delay, ease: 'Sine.easeIn', onComplete: () => tail.destroy() });
}

/** 一朵烟花：中心向外散开 18 颗彩色小点，放大后淡出。 */
function firework(scene: Phaser.Scene, x: number, y: number, color: number): void {
  for (let i = 0; i < 18; i++) {
    const a = (Math.PI * 2 * i) / 18;
    const dot = scene.add.circle(x, y, 9, i % 3 === 0 ? 0xffffff : color, 1).setDepth(EFFECT_DEPTH);
    scene.tweens.add({ targets: dot, x: x + Math.cos(a) * 150, y: y + Math.sin(a) * 150 + 20, duration: 750, ease: 'Quad.easeOut' });
    scene.tweens.add({ targets: dot, alpha: 0, scale: 0.4, duration: 400, delay: 450, onComplete: () => dot.destroy() });
  }
}

export function createSpaceEffects(ctx: EffectContext): ThemeEffects {
  const tex = (id: string) => `${ctx.theme.id}-item-${id}`;
  return {
    /** 卡片位置炸开一圈小星星，一颗流星划过画面上方。约 1.2 秒。 */
    correct(scene, x, y) {
      starRing(scene, x, y - 60, 10, 170, 800);
      shootingStar(scene, 150);
      return waitMs(scene, 1200);
    },

    /** 火箭从底部升空，尾焰留下一道彩色轨迹，飞出画面顶部。约 2.2 秒。 */
    combo(scene) {
      const { width, height } = scene.scale;
      const x = width - 260;
      AudioManager.get(scene).playSfx('sfx.rocket');
      const rocket = scene.add.image(x, height + 160, tex('rocket')).setDisplaySize(240, 240).setDepth(EFFECT_DEPTH);
      scene.tweens.add({ targets: rocket, y: -200, duration: 1700, ease: 'Quad.easeIn', onComplete: () => rocket.destroy() });
      for (let i = 0; i < 14; i++) {
        scene.time.delayedCall(200 + i * 90, () => {
          if (!rocket.scene) return;
          const puff = scene.add.circle(x + rand(-14, 14), rocket.y + 110, rand(14, 22), CONFETTI_COLORS[i % CONFETTI_COLORS.length], 0.9).setDepth(EFFECT_DEPTH - 1);
          scene.tweens.add({ targets: puff, scale: 1.8, alpha: 0, duration: 700, onComplete: () => puff.destroy() });
        });
      }
      return waitMs(scene, 2200);
    },

    /** 满屏烟花（6 朵，依次绽放），一颗带环的行星从角落转进来。约 3.8 秒。 */
    perfect(scene) {
      const { width, height } = scene.scale;
      const audio = AudioManager.get(scene);
      const spots = [
        [0.2, 0.25], [0.8, 0.22], [0.5, 0.16], [0.3, 0.5], [0.72, 0.48], [0.5, 0.36],
      ];
      spots.forEach(([fx, fy], i) => {
        scene.time.delayedCall(200 + i * 400, () => {
          firework(scene, width * fx, height * fy, CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
          if (i % 2 === 0) audio.playSfx('sfx.star');
        });
      });
      const planet = scene.add.image(-200, height - 120, tex('saturn')).setDisplaySize(260, 260).setDepth(EFFECT_DEPTH - 2);
      scene.tweens.add({ targets: planet, x: 220, y: height - 220, angle: 360, duration: 1600, delay: 300, ease: 'Sine.easeOut' });
      scene.tweens.add({ targets: planet, alpha: 0, duration: 400, delay: 3300, onComplete: () => planet.destroy() });
      mascotHappyJump(scene, ctx.mascot, ctx.theme);
      return waitMs(scene, 3800);
    },

    /** 两三颗小星星从主角身边亮起。约 1.4 秒。 */
    finished(scene) {
      const m = ctx.mascot;
      const mx = m?.x ?? scene.scale.width / 2;
      const my = m?.y ?? scene.scale.height / 2;
      [[-170, -120], [0, -190], [170, -120]].forEach(([dx, dy], i) => {
        const s = makeStar(scene, mx + dx, my + dy, 30, STAR_COLORS[i]);
        s.setScale(0);
        scene.tweens.add({ targets: s, scale: 1, duration: 280, delay: i * 200, ease: 'Back.easeOut' });
        scene.tweens.add({ targets: s, alpha: 0, duration: 300, delay: 1050, onComplete: () => s.destroy() });
      });
      return waitMs(scene, 1400);
    },
  };
}
