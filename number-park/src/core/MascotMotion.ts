import type Phaser from 'phaser';
import type { ThemeConfig } from '../themes/types';

/**
 * v2.7（M6）：主角三种状态是同一张图时（theme.mascotMotion），用动画区分状态。
 * 待机：轻轻左右摇晃；思考：歪头两下。开心本来就会跳一下（effects/common.ts、Feedback.nod）。
 * 只有旋转，没有闪烁。
 */
const SWAY_KEY = 'mascotSway';

export function startMascotIdle(scene: Phaser.Scene, theme: ThemeConfig, mascot: Phaser.GameObjects.Image): void {
  if (!theme.mascotMotion) return;
  const sway = scene.tweens.add({ targets: mascot, angle: { from: -4, to: 4 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  mascot.setData(SWAY_KEY, sway);
}

export function playMascotThink(scene: Phaser.Scene, theme: ThemeConfig, mascot: Phaser.GameObjects.Image): void {
  if (!theme.mascotMotion) return;
  const sway = mascot.getData(SWAY_KEY) as Phaser.Tweens.Tween | undefined;
  sway?.pause();
  scene.tweens.chain({
    targets: mascot,
    tweens: [
      { angle: -12, duration: 160, ease: 'Sine.easeOut' },
      { angle: 12, duration: 260, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' },
      { angle: 0, duration: 160, ease: 'Sine.easeIn' },
    ],
    onComplete: () => {
      if (mascot.scene) sway?.resume();
    },
  });
}
