import Phaser from 'phaser';
import type { ThemeConfig } from '../themes/types';
import { AudioManager, playVoiceWithFallback } from './AudioManager';

export interface MascotHandle {
  setTexture(key: string): unknown;
  x: number;
  y: number;
}

export interface FeedbackCardHandle {
  shake?(): void;
  setDisabled?(disabled: boolean): void;
  setGlow?(glow: boolean): void;
  setAlpha?(alpha: number): unknown;
}

export interface CorrectFeedbackOptions {
  scene: Phaser.Scene;
  theme: ThemeConfig;
  mascot?: MascotHandle;
  burstX?: number;
  burstY?: number;
  onComplete?: () => void;
}

export interface WrongFirstOptions {
  scene: Phaser.Scene;
  theme: ThemeConfig;
  card?: FeedbackCardHandle;
  mascot?: MascotHandle;
}

export interface WrongSecondOptions {
  scene: Phaser.Scene;
  correctCard?: FeedbackCardHandle;
  runDemo: (done: () => void) => void;
}

/** 统一答对、第1次答错、第2次答错示范、升级等反馈流程（全程无红叉与惩罚）。 */
export class Feedback {
  static playCorrect(opts: CorrectFeedbackOptions): void {
    const { scene, theme, mascot, burstX, burstY, onComplete } = opts;
    const audio = AudioManager.get(scene);

    audio.playSfx('sfx.correct');

    if (mascot) {
      mascot.setTexture(`${theme.id}-mascot-happy`);
      scene.tweens.add({
        targets: mascot,
        y: mascot.y - 28,
        duration: 180,
        yoyo: true,
        repeat: 1,
        ease: 'Sine.easeOut',
        onComplete: () => mascot.setTexture(`${theme.id}-mascot-idle`),
      });
    }

    const cx = burstX ?? scene.scale.width / 2;
    const cy = burstY ?? scene.scale.height * 0.45;
    Feedback.spawnCelebrationStars(scene, cx, cy);

    const praiseList = theme.voice.praise;
    const praiseKey =
      praiseList.length > 0
        ? praiseList[Math.floor(Math.random() * praiseList.length)]
        : 'praise.common.1';

    playVoiceWithFallback(scene, audio, praiseKey, () => onComplete?.());
  }

  static playWrongFirst(opts: WrongFirstOptions): void {
    const { scene, theme, card, mascot } = opts;
    const audio = AudioManager.get(scene);

    card?.shake?.();
    card?.setDisabled?.(true);

    if (mascot) {
      mascot.setTexture(`${theme.id}-mascot-think`);
    }

    audio.playVoice('fb.retry');
  }

  static playWrongSecond(opts: WrongSecondOptions): void {
    const { scene, correctCard, runDemo } = opts;
    const audio = AudioManager.get(scene);

    playVoiceWithFallback(scene, audio, 'fb.demo', () => {
      runDemo(() => {
        correctCard?.setGlow?.(true);
      });
    });
  }

  static playLevelUp(scene: Phaser.Scene, theme: ThemeConfig, mascot?: MascotHandle): void {
    const audio = AudioManager.get(scene);
    audio.playSfx('sfx.star');
    if (mascot) {
      mascot.setTexture(`${theme.id}-mascot-happy`);
      scene.tweens.add({
        targets: mascot,
        y: mascot.y - 36,
        duration: 220,
        yoyo: true,
        repeat: 2,
      });
    }
    audio.playVoice('fb.levelup');
  }

  static spawnCelebrationStars(scene: Phaser.Scene, x: number, y: number): void {
    const colors = [0xffd54f, 0xff8a65, 0x81c784, 0x4fc3f7];
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8;
      const star = scene.add
        .star(x, y, 5, 8, 18, colors[i % colors.length])
        .setDepth(200);
      scene.tweens.add({
        targets: star,
        x: x + Math.cos(angle) * 140,
        y: y + Math.sin(angle) * 140,
        alpha: 0,
        scale: 0.4,
        angle: 180,
        duration: 550,
        ease: 'Cubic.easeOut',
        onComplete: () => star.destroy(),
      });
    }
  }
}
