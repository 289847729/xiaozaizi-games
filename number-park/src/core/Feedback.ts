import type Phaser from 'phaser';
import type { ThemeConfig } from '../themes/types';
import { playMascotThink } from './MascotMotion';
import { AudioManager, playSequenceWithFallback } from './AudioManager';

/** §5.3（v2.3）：第 1 次答错先说的“答错了”语音，三句随机循环。 */
export const WRONG_FIRST_KEYS = ['fb.wrong.1', 'fb.wrong.2', 'fb.wrong.3'] as const;

/**
 * 随机循环：每轮把全部条目打乱后依次给出，一轮用完再打乱；
 * 新一轮的第一条不和上一轮最后一条相同，所以相邻两次一定不同。
 */
export function createShuffleCycle<T>(items: readonly T[], rng: () => number = Math.random): () => T {
  let bag: T[] = [];
  let last: T | undefined;
  return () => {
    if (bag.length === 0) {
      bag = [...items];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      // bag 从末尾取，末尾那条若和上一次相同，就和开头交换
      if (bag.length > 1 && bag[bag.length - 1] === last) {
        [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
      }
    }
    last = bag.pop()!;
    return last;
  };
}

const nextWrongFirstKey = createShuffleCycle(WRONG_FIRST_KEYS);

export interface FeedbackCardHandle {
  shake?(): void;
  setDisabled?(disabled: boolean): void;
  pulse?(): void;
}

/**
 * §5.3 答错处理（友好地说出答错了；无红叉、无负面音效、不说“错误”）：
 * - 第 1 次答错：卡轻轻摇晃，主角换“想一想”图，语音“答错了”（三句随机循环）+“我们一起来看看”，说完立即讲解；
 * - 讲解后再点错：卡轻轻摇晃，语音“再想想哦”+“看看发光的那张”，正确卡再闪一下（放大一次）；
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
    if (mascot) playMascotThink(scene, theme, mascot);
    const keys = [nextWrongFirstKey(), 'fb.look'];
    return playSequenceWithFallback(scene, AudioManager.get(scene), keys, onVoiceDone);
  }

  /** 讲解后再点错：不再重复讲解。 */
  static playWrongAgain(opts: { scene: Phaser.Scene; card?: FeedbackCardHandle; correctCard?: FeedbackCardHandle }): void {
    const { scene, card, correctCard } = opts;
    card?.shake?.();
    correctCard?.pulse?.();
    AudioManager.get(scene).playSequence(['fb.retry', 'fb.lookglow']);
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
