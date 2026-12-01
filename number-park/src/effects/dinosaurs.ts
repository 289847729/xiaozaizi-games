import type Phaser from 'phaser';
import { AudioManager } from '../core/AudioManager';
import { CONFETTI_COLORS, EFFECT_DEPTH, makeStar, mascotHappyJump, rand, waitMs } from './common';
import type { EffectContext, ThemeEffects } from './types';

/**
 * §8.5.2 恐龙主题特效。程序绘制 + 本主题物件/主角图片。
 * 音效：sfx.stomp（Kenney Impact Sounds，CC0）、sfx.roar（OpenGameArt rubberduck「80 CC0 creature SFX」，已调低音量并去掉高频，不吓人）。
 * 防光敏：镜头抖动每次 ≤ 6px、≤ 200ms；没有闪烁。
 */

/** 地面轻震：Phaser 的 intensity 是画面宽度的比例，0.003 × 1920 ≈ 6px。 */
function softShake(scene: Phaser.Scene): void {
  scene.cameras.main.shake(180, 0.003);
}

/** 一颗恐龙蛋：奶白色椭圆 + 绿色斑点。返回左右两半，方便“裂开”。 */
function makeEgg(scene: Phaser.Scene, x: number, y: number, s: number): { left: Phaser.GameObjects.Graphics; right: Phaser.GameObjects.Graphics } {
  const half = (side: -1 | 1) => {
    const g = scene.add.graphics({ x, y }).setDepth(EFFECT_DEPTH);
    g.fillStyle(0xfff4d6, 1);
    g.lineStyle(4, 0xd6b97a, 1);
    // 半个椭圆：用多边形近似，裂缝是锯齿
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / 12;
      pts.push({ x: side * Math.cos(a) * 46 * s, y: Math.sin(a) * 60 * s });
    }
    for (let i = 0; i < 5; i++) pts.push({ x: side * (i % 2 === 0 ? 0 : 8) * s, y: (60 - i * 30) * s });
    g.fillPoints(pts as unknown as Phaser.Math.Vector2[], true);
    g.strokePoints(pts as unknown as Phaser.Math.Vector2[], true);
    g.fillStyle(0x86efac, 1);
    g.fillCircle(side * 22 * s, -14 * s, 8 * s);
    g.fillCircle(side * 14 * s, 26 * s, 6 * s);
    return g;
  };
  return { left: half(-1), right: half(1) };
}

/** 蛋出现 → 摇一摇 → 裂开 → 蹦出一颗星星。约 1.3 秒。 */
function eggHatch(scene: Phaser.Scene, x: number, y: number, s: number): void {
  const { left, right } = makeEgg(scene, x, y, s);
  for (const g of [left, right]) {
    g.setScale(0);
    scene.tweens.chain({
      targets: g,
      tweens: [
        { scale: 1, duration: 220, ease: 'Back.easeOut' },
        { angle: 10, duration: 90, yoyo: true, repeat: 1 },
        { x: g.x + (g === left ? -40 : 40) * s, angle: g === left ? -25 : 25, alpha: 0, duration: 380, ease: 'Sine.easeOut' },
      ],
      onComplete: () => g.destroy(),
    });
  }
  const star = makeStar(scene, x, y, 30 * s, 0xfacc15);
  star.setScale(0);
  scene.tweens.chain({
    targets: star,
    tweens: [
      { scale: 1, y: y - 90 * s, duration: 320, delay: 600, ease: 'Back.easeOut' },
      { alpha: 0, duration: 300, delay: 250 },
    ],
    onComplete: () => star.destroy(),
  });
}

/** 一个大脚印（三趾）。 */
function makeFootprint(scene: Phaser.Scene, x: number, y: number, flip: boolean): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y }).setDepth(EFFECT_DEPTH - 1);
  g.fillStyle(0x7c5c3b, 0.85);
  g.fillEllipse(0, 18, 64, 70);
  for (const dx of [-26, 0, 26]) g.fillEllipse(dx, -30, 20, 40);
  if (flip) g.setScale(-1, 1);
  return g;
}

export function createDinosaursEffects(ctx: EffectContext): ThemeEffects {
  return {
    /** 地面轻震一下，卡片下方冒出一颗恐龙蛋，裂开后蹦出一颗星星。约 1.3 秒。 */
    correct(scene, x, y) {
      softShake(scene);
      eggHatch(scene, x, y + 150, 0.9);
      return waitMs(scene, 1300);
    },

    /** 一排大脚印“咚咚咚”从左走到右，每步轻震一下，开头一声柔和的“吼”。约 2.3 秒。 */
    combo(scene) {
      const { width, height } = scene.scale;
      const audio = AudioManager.get(scene);
      audio.playSfx('sfx.roar');
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const x = 200 + (i * (width - 400)) / (steps - 1);
        const y = height - 150 + (i % 2 === 0 ? -30 : 30);
        scene.time.delayedCall(250 + i * 300, () => {
          const fp = makeFootprint(scene, x, y, i % 2 === 1);
          fp.setScale(i % 2 === 1 ? -0.2 : 0.2, 0.2);
          scene.tweens.add({ targets: fp, scaleX: i % 2 === 1 ? -1 : 1, scaleY: 1, duration: 120, ease: 'Back.easeOut' });
          scene.tweens.add({ targets: fp, alpha: 0, duration: 400, delay: 2000 - 250 - i * 300, onComplete: () => fp.destroy() });
          audio.playSfx('sfx.stomp');
          softShake(scene);
        });
      }
      return waitMs(scene, 2300);
    },

    /** 画面中间的小火山喷出彩色糖果和星星，散落满屏。约 3.6 秒。 */
    perfect(scene) {
      const { width, height } = scene.scale;
      const cx = width / 2;
      const baseY = height + 10;
      const volcano = scene.add.graphics().setDepth(EFFECT_DEPTH - 3);
      volcano.fillStyle(0x8b5a3c, 1);
      volcano.fillTriangle(cx - 260, baseY, cx + 260, baseY, cx, baseY - 300);
      volcano.fillStyle(0xf97316, 1);
      volcano.fillTriangle(cx - 70, baseY - 192, cx + 70, baseY - 192, cx, baseY - 300);
      volcano.y = 320;
      scene.tweens.add({ targets: volcano, y: 0, duration: 450, ease: 'Back.easeOut' });
      scene.tweens.add({ targets: volcano, y: 320, duration: 400, delay: 3100, onComplete: () => volcano.destroy() });

      const topY = baseY - 300;
      for (let i = 0; i < 36; i++) {
        const delay = 500 + i * 40;
        const isStar = i % 3 === 0;
        const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
        const g = isStar ? makeStar(scene, cx, topY, rand(18, 26), 0xfacc15) : scene.add.graphics({ x: cx, y: topY }).setDepth(EFFECT_DEPTH);
        if (!isStar) {
          g.fillStyle(color, 1);
          g.fillRoundedRect(-18, -12, 36, 24, 12); // 糖果
          g.fillTriangle(-18, 0, -30, -12, -30, 12);
          g.fillTriangle(18, 0, 30, -12, 30, 12);
        }
        g.setAlpha(0);
        const tx = rand(80, width - 80);
        const peak = rand(60, 260);
        scene.tweens.add({ targets: g, alpha: 1, duration: 80, delay });
        scene.tweens.add({ targets: g, x: tx, duration: 1400, delay, ease: 'Linear' });
        scene.tweens.chain({
          targets: g,
          tweens: [
            { y: peak, duration: 600, delay, ease: 'Quad.easeOut' },
            { y: height - rand(40, 200), angle: rand(-180, 180), duration: 800, ease: 'Quad.easeIn' },
            { alpha: 0, duration: 400, delay: 300 },
          ],
          onComplete: () => g.destroy(),
        });
      }
      mascotHappyJump(scene, ctx.mascot, ctx.theme);
      return waitMs(scene, 3600);
    },

    /** 一颗恐龙蛋摇一摇，蹦出一颗星星。约 1.4 秒。 */
    finished(scene) {
      const m = ctx.mascot;
      eggHatch(scene, (m?.x ?? scene.scale.width / 2) + 200, (m?.y ?? scene.scale.height / 2) + 40, 1.1);
      return waitMs(scene, 1400);
    },
  };
}
