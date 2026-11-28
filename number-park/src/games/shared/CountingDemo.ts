import Phaser from 'phaser';
import { FONT_NUMBER } from '../../config';
import {
  AudioManager,
  playVoiceWithFallback,
  speakNumberWithFallback,
} from '../../core/AudioManager';
import type { ItemGroup } from './ItemGroup';
import type { TenFrame } from './TenFrame';

export interface CountOnDemoOptions {
  scene: Phaser.Scene;
  parentLayer: Phaser.GameObjects.Container;
  firstGroup: ItemGroup;
  secondGroup: ItemGroup;
  a: number;
  isCancelled: () => boolean;
  onDone: () => void;
}

export interface CountLeftDemoOptions {
  scene: Phaser.Scene;
  group: ItemGroup;
  isCancelled: () => boolean;
  onDone: () => void;
}

export interface TenFrameDemoOptions {
  scene: Phaser.Scene;
  tenFrame: TenFrame;
  bottomGroup: ItemGroup;
  op: 'add' | 'sub';
  a: number;
  b: number;
  answer: number;
  isCancelled: () => boolean;
  onDone: () => void;
}

/** 共享示范动画模块：实现“接着数”“数剩下的”“十格框”三种完整教学示范，期间锁定悬停朗读。 */
export class CountingDemo {
  /** L1~L2 接着数：第一组上方标出总数 a 并播 num.a，随后第二组逐个跳动并标 a+1, a+2... */
  static runCountOn(opts: CountOnDemoOptions): void {
    const { scene, parentLayer, firstGroup, secondGroup, a, isCancelled, onDone } = opts;
    const audio = AudioManager.get(scene);
    audio.setHoverBlocked(true);

    firstGroup.resetCounts();
    secondGroup.resetCounts();

    const finish = () => {
      audio.setHoverBlocked(false);
      if (!isCancelled() && scene.scene.isActive()) {
        onDone();
      }
    };

    // 在第一组上方显示醒目的“a”气泡，帮助建立“接着数”起点心像
    const anchor = firstGroup.getBoundsCenterTop();
    const bubble = scene.add.container(anchor.x, Math.max(305, anchor.y - 36));
    const pill = scene.add.graphics();
    pill.fillStyle(0xff9f1c, 1);
    pill.fillCircle(0, 0, 38);
    pill.lineStyle(5, 0xffffff, 1);
    pill.strokeCircle(0, 0, 38);
    const label = scene.add
      .text(0, -1, String(a), {
        fontFamily: FONT_NUMBER,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    bubble.add([pill, label]);
    bubble.setScale(0.3);
    parentLayer.add(bubble);

    scene.tweens.add({
      targets: bubble,
      scale: 1.08,
      duration: 240,
      ease: 'Back.easeOut',
      onComplete: () => {
        if (bubble.scene) bubble.setScale(1);
      },
    });

    for (const item of firstGroup.items) {
      firstGroup.bounceItem(item, 14, 1.05, 160);
    }

    const secondItems = secondGroup.getActiveItems();
    const stepNext = (idx: number) => {
      if (isCancelled() || !scene.scene.isActive()) {
        audio.setHoverBlocked(false);
        return;
      }
      if (idx >= secondItems.length) {
        scene.time.delayedCall(260, finish);
        return;
      }
      const order = a + idx + 1;
      secondGroup.showStepCount(idx, order);
      speakNumberWithFallback(scene, audio, order, () => {
        if (isCancelled() || !scene.scene.isActive()) {
          audio.setHoverBlocked(false);
          return;
        }
        scene.time.delayedCall(150, () => stepNext(idx + 1));
      });
    };

    speakNumberWithFallback(scene, audio, a, () => {
      if (isCancelled() || !scene.scene.isActive()) {
        audio.setHoverBlocked(false);
        return;
      }
      scene.time.delayedCall(220, () => stepNext(0));
    });
  }

  /** L3 数剩下的：先淡出跑走的物件，剩下的逐个跳动并标 1, 2, 3... */
  static runCountLeft(opts: CountLeftDemoOptions): void {
    const { scene, group, isCancelled, onDone } = opts;
    const audio = AudioManager.get(scene);
    audio.setHoverBlocked(true);
    group.resetCounts();

    const finish = () => {
      audio.setHoverBlocked(false);
      if (!isCancelled() && scene.scene.isActive()) {
        onDone();
      }
    };

    const activeItems = group.getActiveItems();
    const stepNext = (idx: number) => {
      if (isCancelled() || !scene.scene.isActive()) {
        audio.setHoverBlocked(false);
        return;
      }
      if (idx >= activeItems.length) {
        scene.time.delayedCall(260, finish);
        return;
      }
      const order = idx + 1;
      const item = activeItems[idx];
      item.counted = true;
      item.order = order;
      item.ring.setVisible(true);
      item.badgeBg.setVisible(true);
      item.badgeText.setText(String(order)).setVisible(true);
      group.bounceItem(item, 24, 1.1, 130);

      speakNumberWithFallback(scene, audio, order, () => {
        if (isCancelled() || !scene.scene.isActive()) {
          audio.setHoverBlocked(false);
          return;
        }
        scene.time.delayedCall(150, () => stepNext(idx + 1));
      });
    };

    group.fadeOutRemoved(300, () => {
      if (isCancelled() || !scene.scene.isActive()) {
        audio.setHoverBlocked(false);
        return;
      }
      scene.time.delayedCall(160, () => stepNext(0));
    });
  }

  /** L4 十格框讲解：加法播 count.tenframe.{answer}（十和几，合起来是十几）；减法淡出下排并播 ans.sub.{a}.{b}。 */
  static runTenFrame(opts: TenFrameDemoOptions): void {
    const { scene, tenFrame, bottomGroup, op, a, b, answer, isCancelled, onDone } = opts;
    const audio = AudioManager.get(scene);
    audio.setHoverBlocked(true);

    const finish = () => {
      audio.setHoverBlocked(false);
      if (!isCancelled() && scene.scene.isActive()) {
        onDone();
      }
    };

    tenFrame.highlightTopTen();

    if (op === 'add') {
      bottomGroup.items.forEach((item, idx) => {
        scene.time.delayedCall(idx * 90, () => {
          if (isCancelled() || !scene.scene.isActive()) return;
          bottomGroup.bounceItem(item, 18, 1.08, 140);
        });
      });
      playVoiceWithFallback(scene, audio, `count.tenframe.${answer}`, () => {
        scene.time.delayedCall(220, finish);
      });
      return;
    }

    // 减法：(10 + n) - n = 10
    bottomGroup.fadeOutRemoved(300, () => {
      if (isCancelled() || !scene.scene.isActive()) {
        audio.setHoverBlocked(false);
        return;
      }
      tenFrame.redrawBottomHighlight(0);
      playVoiceWithFallback(scene, audio, `ans.sub.${a}.${b}`, () => {
        scene.time.delayedCall(220, finish);
      });
    });
  }
}
