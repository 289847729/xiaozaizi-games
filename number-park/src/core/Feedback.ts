import type Phaser from 'phaser';
import type { ThemeConfig } from '../themes/types';
import { AudioManager, playVoiceWithFallback } from './AudioManager';

export interface FeedbackCardHandle {
  shake?(): void;
  setDisabled?(disabled: boolean): void;
  pulse?(): void;
}

/**
 * §5.3 答错处理（全程无红叉、无负面音效、不出现“错误”二字）：
 * - 第 1 次答错：卡轻轻摇晃，主角换“想一想”图，语音“我们一起来看看”，说完立即讲解；
 * - 讲解后再点错：卡轻轻摇晃，语音“看看发光的那张”，正确卡再闪一下（放大一次）；
 * - 讲解后点对：主角点头（答案变绿和语音“对啦！”由场景处理）。
 */
export class Feedback {
  /** 第 1 次答错。返回语音兜底计时器，说完调用 onVoiceDone（场景在这里开始讲解）。 */
  static playWrongFirst(opts: {
    scene: Phaser.Scene;
    theme: ThemeConfig;
    card?: FeedbackCardHandle;
    mascot?: Phaser.GameObjects.Image;
    onVoiceDone: () => void;
  }): Phaser.Time.TimerEvent {
    const { scene, theme, card, mascot, onVoiceDone } = opts;
    card?.shake?.();
    mascot?.setTexture(`${theme.id}-mascot-think`);
    return playVoiceWithFallback(scene, AudioManager.get(scene), 'fb.look', onVoiceDone);
  }

  /** 讲解后再点错：不再重复讲解。 */
  static playWrongAgain(opts: { scene: Phaser.Scene; card?: FeedbackCardHandle; correctCard?: FeedbackCardHandle }): void {
    const { scene, card, correctCard } = opts;
    card?.shake?.();
    correctCard?.pulse?.();
    AudioManager.get(scene).playVoice('fb.lookglow');
  }

  /** 讲解后点对：主角点头（不放答对特效）。 */
  static nod(scene: Phaser.Scene, theme: ThemeConfig, mascot?: Phaser.GameObjects.Image): void {
    if (!mascot) return;
    mascot.setTexture(`${theme.id}-mascot-happy`);
    const baseY = mascot.y;
    scene.tweens.add({
      targets: mascot,
      y: baseY + 14,
      duration: 160,
      yoyo: true,
      repeat: 1,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        mascot.y = baseY;
        if (mascot.scene) mascot.setTexture(`${theme.id}-mascot-idle`);
      },
    });
  }
}
