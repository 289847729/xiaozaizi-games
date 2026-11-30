import type Phaser from 'phaser';
import { AudioManager, playSequenceWithFallback } from '../../core/AudioManager';
import type { ArithQuestion } from '../types';
import { ItemGroup, type ItemRef } from './ItemGroup';
import { TenFrame, computeTenFrameLayout } from './TenFrame';

export interface EquationDemoOptions {
  scene: Phaser.Scene;
  parentLayer: Phaser.GameObjects.Container;
  /** 物件贴图 key（本题的物件）。 */
  textureKey: string;
  q: ArithQuestion;
  isCancelled: () => boolean;
  onDone: () => void;
  /** 讲解进行到第几步（测试和截图用）。 */
  onStep?: (step: string) => void;
}

/**
 * §4.1.4 只有算式（L5~L7）的讲解：临时搭一个十格框，用物件演示。
 * - tenFrame（L5）：十格框表示 a，下排加入或拿走 b 个；
 * - makeTen（L6）：上排 a 个，b 个里有 10 − a 个飞上去凑满十，剩下的留在下排；
 * - breakTen（L7）：a 分成十和几，从十里拿走 b 个，剩下的合起来。
 * 讲解画面留在屏幕上，换题时随题目层一起清掉；再次讲解前先清掉上一次的。
 * 返回讲解所在的容器。
 */
export function runEquationDemo(opts: EquationDemoOptions): Phaser.GameObjects.Container {
  const { scene, parentLayer, textureKey, q, isCancelled, onDone, onStep } = opts;
  const audio = AudioManager.get(scene);
  const layer = scene.add.container(0, 0);
  parentLayer.add(layer);
  audio.setHoverBlocked(true);

  let stopped = false;
  const alive = () => {
    if (stopped) return false;
    if (isCancelled() || !scene.scene.isActive() || !layer.scene) {
      stopped = true;
      audio.setHoverBlocked(false);
      return false;
    }
    return true;
  };
  const finish = () => {
    if (!alive()) return;
    stopped = true;
    audio.setHoverBlocked(false);
    onStep?.('done');
    onDone();
  };
  const wait = (ms: number, next: () => void) => {
    scene.time.delayedCall(ms, () => {
      if (alive()) next();
    });
  };
  const say = (keys: string[], next: () => void) => {
    playSequenceWithFallback(scene, audio, keys, () => {
      if (alive()) next();
    });
  };
  /** 语音和动画同时开始，两者都结束后再继续。 */
  const sayWhile = (keys: string[], anim: (animDone: () => void) => void, next: () => void) => {
    let voiceDone = false;
    let animDone = false;
    const check = () => {
      if (voiceDone && animDone) next();
    };
    say(keys, () => {
      voiceDone = true;
      check();
    });
    anim(() => {
      if (!alive()) return;
      animDone = true;
      check();
    });
  };
  const moveItem = (item: ItemRef, x: number, y: number, delay: number, onComplete: () => void) => {
    scene.tweens.add({
      targets: item.container,
      x,
      y,
      delay,
      duration: 450,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        item.x = x;
        item.y = y;
        onComplete();
      },
    });
  };
  const moveAll = (moves: Array<{ item: ItemRef; x: number; y: number }>, done: () => void) => {
    if (moves.length === 0) return done();
    let finished = 0;
    moves.forEach((m, i) =>
      moveItem(m.item, m.x, m.y, i * 90, () => {
        finished += 1;
        if (finished === moves.length) done();
      }),
    );
  };
  const bounceAll = (groups: ItemGroup[]) => {
    let i = 0;
    for (const g of groups) {
      for (const item of g.getActiveItems()) {
        const it = item;
        const grp = g;
        scene.time.delayedCall(i * 90, () => {
          if (alive()) grp.bounceItem(it, 18, 1.08, 140);
        });
        i += 1;
      }
    }
  };

  const callbacks = { canInteract: () => false, getNextOrder: () => 0 };
  const { a, b, answer } = q;

  if (q.hint === 'makeTen') {
    // L6 凑十法：8 + 5 → 上排 8 个，下排 5 个；2 个飞上去凑成十，下排剩 3 个
    const need = 10 - a;
    const rest = b - need;
    const tf = computeTenFrameLayout(10, b);
    const frame = new TenFrame(scene, layer, tf.meta, b);
    const top = new ItemGroup(scene, layer, textureKey, tf.topSlots.slice(0, a), callbacks);
    const bottom = new ItemGroup(scene, layer, textureKey, tf.bottomSlots, callbacks);
    onStep?.('show');
    wait(500, () => {
      onStep?.('fill');
      const fly = bottom.items.slice(0, need).map((item, i) => ({ item, x: tf.meta.colXs[a + i], y: tf.meta.topRowY }));
      sayWhile([`hint.maketen.${a}`], (done) => moveAll(fly, done), () => {
        frame.highlightTopTen();
        onStep?.('ten');
        const tidy = bottom.items.slice(need).map((item, i) => ({ item, x: tf.meta.colXs[i], y: tf.meta.bottomRowY }));
        moveAll(tidy, () => {
          if (!alive()) return;
          frame.redrawBottomHighlight(rest);
          bounceAll([top, bottom]);
          say([`ans.add.10.${rest}`, `ans.add.${a}.${b}`], () => wait(220, finish));
        });
      });
    });
    return layer;
  }

  if (q.hint === 'breakTen') {
    // L7 破十法：13 − 5 → 十和三；从十里拿走 5 个剩 5 个；5 和 3 合起来是 8
    const ones = a - 10;
    const tf = computeTenFrameLayout(10, ones);
    const frame = new TenFrame(scene, layer, tf.meta, ones);
    const top = new ItemGroup(scene, layer, textureKey, tf.topSlots, callbacks);
    const bottom = new ItemGroup(scene, layer, textureKey, tf.bottomSlots, callbacks);
    onStep?.('show');
    wait(500, () => {
      frame.highlightTopTen();
      onStep?.('split');
      say([`hint.split.${a}`], () => {
        onStep?.('takeAway');
        const removeIdx = Array.from({ length: b }, (_, i) => 10 - b + i);
        sayWhile([`ans.sub.10.${b}`], (done) => top.animateRunAwayToGhost(removeIdx, 1980, done), () => {
          top.fadeOutRemoved(300, () => {
            if (!alive()) return;
            onStep?.('combine');
            // 合起来：下排的个位飞到上排空出来的位置，和剩下的排成一排（答案 < 10，放得下）
            const join = bottom.items.map((item, i) => ({ item, x: tf.meta.colXs[10 - b + i], y: tf.meta.topRowY }));
            sayWhile([`ans.add.${10 - b}.${ones}`], (done) => moveAll(join, done), () => {
              frame.redrawBottomHighlight(0);
              bounceAll([top, bottom]);
              say([`ans.sub.${a}.${b}`], () => wait(220, finish));
            });
          });
        });
      });
    });
    return layer;
  }

  // L5 十格框：12 + 3 → 十和二，下排再来 3 个；15 − 2 → 下排拿走 2 个
  const onesA = a - 10;
  const bottomCount = q.op === 'add' ? onesA + b : onesA;
  const tf = computeTenFrameLayout(10, bottomCount);
  const frame = new TenFrame(scene, layer, tf.meta, onesA);
  new ItemGroup(scene, layer, textureKey, tf.topSlots, callbacks);
  const bottom = new ItemGroup(scene, layer, textureKey, tf.bottomSlots, callbacks);
  const resultKeys = (opKey: string) => (answer > 10 ? [`count.tenframe.${answer}`, opKey] : [opKey]);
  if (q.op === 'add') {
    for (const item of bottom.items.slice(onesA)) item.container.setAlpha(0);
  }
  onStep?.('show');
  wait(500, () => {
    frame.highlightTopTen();
    onStep?.(q.op === 'add' ? 'addIn' : 'takeAway');
    const anim = (done: () => void) => {
      if (q.op === 'add') {
        const incoming = bottom.items.slice(onesA);
        let finished = 0;
        incoming.forEach((item, i) => {
          item.container.setPosition(item.x + 360, item.y - 30);
          scene.tweens.add({
            targets: item.container,
            x: item.x,
            y: item.y,
            alpha: 1,
            delay: i * 90,
            duration: 420,
            ease: 'Back.easeOut',
            onComplete: () => {
              finished += 1;
              if (finished === incoming.length) done();
            },
          });
        });
      } else {
        const removeIdx = Array.from({ length: b }, (_, i) => onesA - b + i);
        bottom.animateRunAwayToGhost(removeIdx, 1980, () => bottom.fadeOutRemoved(300, done));
      }
    };
    anim(() => {
      if (!alive()) return;
      frame.redrawBottomHighlight(answer - 10);
      onStep?.('result');
      say(resultKeys(`ans.${q.op}.${a}.${b}`), () => wait(220, finish));
    });
  });
  return layer;
}
