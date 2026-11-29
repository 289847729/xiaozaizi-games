import Phaser from 'phaser';
import type { ThemeConfig } from '../themes/types';
import type { EffectContext, ThemeEffects } from './types';

/**
 * §8.5.1 共同部分与回退特效。
 * 防光敏：这里所有动画只有位移、缩放、旋转和淡出，没有闪烁、没有整屏闪白、没有镜头抖动。
 */

export const EFFECT_DEPTH = 200;
export const CONFETTI_COLORS = [0xffd54f, 0xff8a65, 0x81c784, 0x4fc3f7, 0xba68c8, 0xf06292];

/** 等待 ms 毫秒（游戏时钟）；场景关闭时立即结束，避免 Promise 悬空。 */
export function waitMs(scene: Phaser.Scene, ms: number): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      scene.events.off('shutdown', finish);
      resolve();
    };
    scene.time.delayedCall(ms, finish);
    scene.events.once('shutdown', finish);
  });
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/** 一片彩纸：从 (x, y) 出发，按给定位移和时长飘落、旋转、淡出。 */
function spawnConfettiPiece(
  scene: Phaser.Scene,
  x: number,
  y: number,
  dx: number,
  dy: number,
  duration: number,
  delay = 0,
): void {
  const color = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
  const piece = scene.add
    .rectangle(x, y, rand(12, 20), rand(18, 28), color)
    .setDepth(EFFECT_DEPTH)
    .setAngle(rand(0, 360))
    .setAlpha(0);
  scene.tweens.add({
    targets: piece,
    alpha: 1,
    duration: 80,
    delay,
  });
  scene.tweens.add({
    targets: piece,
    x: x + dx,
    y: y + dy,
    angle: piece.angle + rand(-240, 240),
    duration,
    delay,
    ease: 'Cubic.easeOut',
  });
  scene.tweens.add({
    targets: piece,
    alpha: 0,
    duration: Math.min(300, duration / 3),
    delay: delay + duration - Math.min(300, duration / 3),
    onComplete: () => piece.destroy(),
  });
}

/** 从一点向四周炸开的彩纸。 */
export function confettiBurst(scene: Phaser.Scene, x: number, y: number, count: number, duration: number): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + rand(-0.2, 0.2);
    const dist = rand(120, 220);
    spawnConfettiPiece(scene, x, y, Math.cos(angle) * dist, Math.sin(angle) * dist + 80, duration, rand(0, 80));
  }
}

/** 从画面顶部落下的彩纸雨。 */
export function confettiRain(scene: Phaser.Scene, count: number, duration: number, spread: number): void {
  const { width } = scene.scale;
  for (let i = 0; i < count; i++) {
    spawnConfettiPiece(scene, rand(40, width - 40), rand(-60, -20), rand(-80, 80), rand(600, 900), duration, rand(0, spread));
  }
}

/** 主角开心跳一下（换开心图，跳完换回待机图）。 */
export function mascotHappyJump(scene: Phaser.Scene, mascot: Phaser.GameObjects.Image | undefined, theme: ThemeConfig): void {
  if (!mascot) return;
  const baseY = mascot.y;
  mascot.setTexture(`${theme.id}-mascot-happy`);
  scene.tweens.add({
    targets: mascot,
    y: baseY - 28,
    duration: 180,
    yoyo: true,
    repeat: 1,
    ease: 'Sine.easeOut',
    onComplete: () => {
      mascot.y = baseY;
      if (mascot.scene) mascot.setTexture(`${theme.id}-mascot-idle`);
    },
  });
}

/** 一颗金星从 from 飞到 to（顶部星位），落下时调用 onLand。 */
export function flyStar(
  scene: Phaser.Scene,
  from: { x: number; y: number },
  to: { x: number; y: number },
  onLand: () => void,
  duration = 550,
): void {
  const star = scene.add.star(from.x, from.y, 5, 16, 34, 0xffca28).setStrokeStyle(4, 0xf59e0b).setDepth(EFFECT_DEPTH + 5);
  scene.tweens.add({
    targets: star,
    x: to.x,
    y: to.y,
    scale: 0.8,
    angle: 144,
    duration,
    ease: 'Cubic.easeInOut',
    onComplete: () => {
      star.destroy();
      onLand();
    },
  });
}

export interface CorrectCommonCard {
  x: number;
  y: number;
  celebrate(): unknown;
}

export interface CorrectCommonOptions {
  scene: Phaser.Scene;
  theme: ThemeConfig;
  card: CorrectCommonCard;
  mascot?: Phaser.GameObjects.Image;
  /** 顶部星位的位置。 */
  starTarget: { x: number; y: number };
  /** 金星落到星位时调用（星位变金）。 */
  onStarLanded: () => void;
}

/** §8.5.1 共同部分：卡片放大发金光、金星从卡片飞到顶部星位、主角开心跳一下（“?”变绿由场景处理）。约 0.8 秒。 */
export function playCorrectCommon(opts: CorrectCommonOptions): Promise<void> {
  const { scene, theme, card, mascot, starTarget, onStarLanded } = opts;
  card.celebrate();
  mascotHappyJump(scene, mascot, theme);
  flyStar(scene, { x: card.x, y: card.y - 60 }, starTarget, onStarLanded);
  return waitMs(scene, 800);
}

/** 回退特效：所有主题都能用的彩纸效果（§8.5.1“主题未实现专属特效时，回退到 common 的彩纸效果”）。 */
export function createCommonEffects(ctx: EffectContext): ThemeEffects {
  return {
    correct(scene, x, y) {
      confettiBurst(scene, x, y, 18, 900);
      return waitMs(scene, 1100);
    },
    combo(scene) {
      confettiRain(scene, 40, 1500, 500);
      return waitMs(scene, 2100);
    },
    perfect(scene) {
      confettiRain(scene, 45, 1800, 300);
      scene.time.delayedCall(1200, () => confettiRain(scene, 45, 1800, 300));
      return waitMs(scene, 3400);
    },
    finished(scene) {
      const m = ctx.mascot;
      confettiBurst(scene, m?.x ?? scene.scale.width / 2, m?.y ?? scene.scale.height / 2, 14, 900);
      return waitMs(scene, 1100);
    },
  };
}
