import type Phaser from 'phaser';
import { AudioManager } from '../core/AudioManager';
import { CONFETTI_COLORS, EFFECT_DEPTH, itemTextures, mascotHappyJump, rand, waitMs } from './common';
import type { EffectContext, ThemeEffects } from './types';

/**
 * §8.5.2 汽车主题特效。程序绘制 + 本主题物件图片（出租车、警车、救护车、消防车）。
 * 音效：sfx.horn（OpenGameArt yaroslavnovikov「Car signal」，CC0）。
 * 防光敏：红绿灯 1.2 秒内只换 2 次颜色；没有闪烁、没有镜头抖动。
 */

/** 一辆车从 (x, y) 开到画面右边外，后面拖一串彩带。 */
function driveOut(scene: Phaser.Scene, tex: string, x: number, y: number, size: number, duration: number, delay = 0): void {
  const { width } = scene.scale;
  const car = scene.add.image(x, y, tex).setDisplaySize(size, size).setDepth(EFFECT_DEPTH);
  const ribbons: Phaser.GameObjects.Rectangle[] = [];
  for (let i = 0; i < 4; i++) {
    const r = scene.add.rectangle(x - size * 0.4, y - 30 + i * 18, 10, 10, CONFETTI_COLORS[i], 0.9).setOrigin(1, 0.5).setDepth(EFFECT_DEPTH - 1);
    ribbons.push(r);
  }
  const toX = width + size;
  scene.tweens.add({ targets: car, x: toX, duration, delay, ease: 'Quad.easeIn', onComplete: () => car.destroy() });
  scene.tweens.add({
    targets: ribbons,
    x: toX - size * 0.4,
    width: 220,
    duration,
    delay,
    ease: 'Quad.easeIn',
    onComplete: () => ribbons.forEach((r) => r.destroy()),
  });
}

/** 黑白方格终点线。 */
function makeFinishLine(scene: Phaser.Scene, x: number, top: number, bottom: number): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics().setDepth(EFFECT_DEPTH - 2);
  const cell = 30;
  for (let row = 0; row * cell < bottom - top; row++) {
    for (let col = 0; col < 2; col++) {
      g.fillStyle((row + col) % 2 === 0 ? 0x111827 : 0xffffff, 1);
      g.fillRect(x + col * cell, top + row * cell, cell, cell);
    }
  }
  return g;
}

/** 红绿灯：红 → 黄 → 绿，每 400ms 换一次。返回灯箱，调用方负责销毁。 */
function makeTrafficLight(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
  const box = scene.add.graphics();
  box.fillStyle(0x334155, 1);
  box.fillRoundedRect(-60, -170, 120, 340, 30);
  const lamps = [0xef4444, 0xfacc15, 0x22c55e].map((c, i) => scene.add.circle(0, -105 + i * 105, 42, c, 0.2));
  const c = scene.add.container(x, y, [box, ...lamps]).setDepth(EFFECT_DEPTH);
  lamps.forEach((lamp, i) => {
    scene.time.delayedCall(i * 400, () => {
      lamps.forEach((l) => l.setFillStyle(l.fillColor, 0.2));
      lamp.setFillStyle(lamp.fillColor, 1);
    });
  });
  return c;
}

export function createVehiclesEffects(ctx: EffectContext): ThemeEffects {
  return {
    /** 一辆小车从卡片位置开出去，后面拖着彩带，配“嘀嘀”喇叭。约 1.2 秒。 */
    correct(scene, x, y) {
      const textures = itemTextures(ctx);
      AudioManager.get(scene).playSfx('sfx.horn');
      driveOut(scene, textures[Math.floor(rand(0, textures.length))], x, y - 150, 150, 1000);
      return waitMs(scene, 1200);
    },

    /** 赛车从左冲到右，冲过黑白方格终点线，终点线上彩带飘起。约 2.2 秒。 */
    combo(scene) {
      const { width, height } = scene.scale;
      const lineX = width - 260;
      const line = makeFinishLine(scene, lineX, height - 360, height - 40);
      const textures = itemTextures(ctx);
      const car = scene.add.image(-160, height - 200, textures[0]).setDisplaySize(220, 220).setDepth(EFFECT_DEPTH);
      AudioManager.get(scene).playSfx('sfx.horn');
      scene.tweens.add({ targets: car, x: width + 200, duration: 1300, ease: 'Quad.easeIn', onComplete: () => car.destroy() });
      scene.time.delayedCall(1000, () => {
        for (let i = 0; i < 16; i++) {
          const r = scene.add.rectangle(lineX + 30, height - 360, 14, 26, CONFETTI_COLORS[i % CONFETTI_COLORS.length]).setDepth(EFFECT_DEPTH + 1);
          scene.tweens.add({
            targets: r,
            x: lineX + 30 + rand(-200, 200),
            y: height - 360 - rand(80, 260),
            angle: rand(-360, 360),
            alpha: 0,
            duration: 1000,
            ease: 'Quad.easeOut',
            onComplete: () => r.destroy(),
          });
        }
      });
      scene.tweens.add({ targets: line, alpha: 0, duration: 300, delay: 1900, onComplete: () => line.destroy() });
      return waitMs(scene, 2200);
    },

    /** 红绿灯依次亮到绿灯，一队小车（本主题物件）排队从画面中游行过去。约 3.8 秒。 */
    perfect(scene) {
      const { width, height } = scene.scale;
      const light = makeTrafficLight(scene, 200, height / 2 - 60);
      const textures = itemTextures(ctx);
      const y = height - 190;
      scene.time.delayedCall(900, () => {
        AudioManager.get(scene).playSfx('sfx.horn');
        for (let i = 0; i < 6; i++) {
          const car = scene.add.image(-150 - i * 230, y, textures[i % textures.length]).setDisplaySize(200, 200).setDepth(EFFECT_DEPTH);
          scene.tweens.add({ targets: car, x: width + 200 + (5 - i) * 230, duration: 2600, ease: 'Linear', onComplete: () => car.destroy() });
          scene.tweens.add({ targets: car, y: y - 12, duration: 200, yoyo: true, repeat: 5, delay: i * 80, ease: 'Sine.easeInOut' });
        }
      });
      scene.tweens.add({ targets: light, alpha: 0, duration: 400, delay: 3300, onComplete: () => light.destroy() });
      mascotHappyJump(scene, ctx.mascot, ctx.theme);
      return waitMs(scene, 3800);
    },

    /** 一辆小车按两下喇叭，开出去。约 1.6 秒。 */
    finished(scene) {
      const m = ctx.mascot;
      const textures = itemTextures(ctx);
      const x = (m?.x ?? scene.scale.width / 2) + 230;
      const y = (m?.y ?? scene.scale.height / 2) + 60;
      const car = scene.add.image(x, y, textures[0]).setDisplaySize(160, 160).setDepth(EFFECT_DEPTH);
      const audio = AudioManager.get(scene);
      audio.playSfx('sfx.horn');
      scene.tweens.chain({
        targets: car,
        tweens: [
          { scale: car.scale * 1.12, duration: 140, yoyo: true, repeat: 1 },
          { x: scene.scale.width + 200, duration: 800, ease: 'Quad.easeIn' },
        ],
        onComplete: () => car.destroy(),
      });
      return waitMs(scene, 1600);
    },
  };
}
