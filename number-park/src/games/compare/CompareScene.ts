import Phaser from 'phaser';
import { FONT_NUMBER, SCENE_KEYS } from '../../config';
import { AudioManager, playSequenceWithFallback } from '../../core/AudioManager';
import { NumberCard } from '../../ui/NumberCard';
import { RoundScene } from '../shared/RoundScene';
import type { CompareQuestion, GameId } from '../types';
import { compareAnswer, compareAnswerKey, compareSignature, generateCompareRound } from './generator';

const CARD_Y = 450;
const CARD_XS = [600, 1320] as const;
const CARD_W = 420;
const CARD_H = 340;
const CARD_FONT = 170;
const DOT_R = 24;
const DOT_STEP = 62;
const DOTS_TOP = 700;

/** 点的位置：每行 5 个，满 10 个多空一点（两行就是一个十格框）。 */
function dotPositions(n: number, cx: number): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 5);
    const col = i % 5;
    out.push({ x: cx + (col - 2) * DOT_STEP, y: DOTS_TOP + row * DOT_STEP + Math.floor(i / 10) * 20 });
  }
  return out;
}

/** §4.2 比一比：左右两个数，问哪个大或哪个小，点数字卡作答。 */
export class CompareScene extends RoundScene<CompareQuestion> {
  protected readonly gameId: GameId = 'compare';
  /** 两边的点（讲解和测试用）；index 0 是左边。 */
  public dots: Phaser.GameObjects.Arc[][] = [[], []];
  /** 讲解进行到第几步（测试和截图用）。 */
  public demoStep?: string;

  constructor() {
    super(SCENE_KEYS.COMPARE);
  }

  protected generateRound(level: number): CompareQuestion[] {
    return generateCompareRound(level, Math.random, this.progress.getLastRound('compare'));
  }

  protected signature(q: CompareQuestion): string {
    return compareSignature(q);
  }

  protected answerOf(q: CompareQuestion): number {
    return compareAnswer(q);
  }

  protected questionVoiceKeys(q: CompareQuestion): string[] {
    const ask = q.ask === 'bigger' ? 'q.compare.bigger' : 'q.compare.smaller';
    return q.level >= 4 ? [ask, 'q.compare.tens'] : [ask];
  }

  protected answerVoiceKeys(q: CompareQuestion): string[] {
    return [compareAnswerKey(q)];
  }

  protected renderQuestion(q: CompareQuestion): void {
    this.demoStep = undefined;
    this.dots = [[], []];
    const primary = Phaser.Display.Color.HexStringToColor(this.theme.palette.primary).color;
    [q.left, q.right].forEach((value, side) => {
      const card = new NumberCard(this, {
        x: CARD_XS[side],
        y: CARD_Y,
        value,
        width: CARD_W,
        height: CARD_H,
        fontSize: CARD_FONT,
        accentColor: primary,
        onSelect: (v, c) => this.handleOptionSelect(v, c),
      });
      this.questionLayer.add(card);
      this.optionCards.push(card);
      if (q.showDots) this.createDots(side, value, true);
    });
  }

  protected revealOptions(): void {
    for (const card of this.optionCards) {
      this.tweens.add({ targets: card, scale: 1.06, duration: 140, yoyo: true, ease: 'Sine.easeOut' });
    }
  }

  private createDots(side: number, n: number, visible: boolean): void {
    const color = side === 0 ? 0x38bdf8 : 0xa78bfa;
    this.dots[side] = dotPositions(n, CARD_XS[side]).map((p) => {
      const dot = this.add.circle(p.x, p.y, DOT_R, color).setStrokeStyle(3, 0xffffff).setVisible(visible);
      this.questionLayer.add(dot);
      return dot;
    });
  }

  protected runDemo(q: CompareQuestion, isCancelled: () => boolean, done: () => void): void {
    const audio = AudioManager.get(this);
    const step = (name: string) => {
      this.demoStep = name;
    };
    const say = (keys: string[], next: () => void) => {
      const timer = playSequenceWithFallback(this, audio, keys, () => {
        if (!isCancelled()) next();
      });
      this.questionTimers.push(timer);
    };
    const finish = () => {
      step('done');
      done();
    };

    if (q.level >= 4) {
      this.runTensDemo(q, step, say, finish);
      return;
    }

    // L1~L3：两边的点一对一对同时跳一下，多出来的点变橙色放大
    if (this.dots[0].length === 0) {
      this.createDots(0, q.left, true);
      this.createDots(1, q.right, true);
    }
    step('pair');
    const pairs = Math.min(q.left, q.right);
    const stepMs = pairs > 10 ? 90 : 140;
    for (let i = 0; i < pairs; i++) {
      this.scheduleQuestionTimer(i * stepMs, () => {
        if (isCancelled()) return;
        for (const side of [0, 1]) {
          const dot = this.dots[side][i];
          this.tweens.add({ targets: dot, scale: 1.35, duration: 110, yoyo: true });
        }
      });
    }
    this.scheduleQuestionTimer(pairs * stepMs + 250, () => {
      if (isCancelled()) return;
      step('extra');
      const bigSide = q.left > q.right ? 0 : 1;
      for (const dot of this.dots[bigSide].slice(pairs)) {
        dot.setFillStyle(0xff9f1c);
        this.tweens.add({ targets: dot, scale: 1.3, duration: 220, ease: 'Back.easeOut' });
      }
      say(this.answerVoiceKeys(q), () => this.scheduleQuestionTimer(220, finish));
    });
  }

  /** L4：两个十位放大高亮，“先看前面的数字”；十位一样时再高亮个位。 */
  private runTensDemo(
    q: CompareQuestion,
    step: (name: string) => void,
    say: (keys: string[], next: () => void) => void,
    finish: () => void,
  ): void {
    const digits = [q.left, q.right].map((value, side) => {
      const card = this.optionCards[side];
      card.setNumberAlpha(0);
      const style = { fontFamily: FONT_NUMBER, fontSize: `${CARD_FONT}px`, fontStyle: 'bold', color: '#1e293b' };
      const full = this.add.text(0, 0, String(value), style).setVisible(false);
      const half = full.width / 4 + 14;
      full.destroy();
      const tens = value >= 10 ? this.add.text(card.x - half, card.y - 4, String(Math.floor(value / 10)), style).setOrigin(0.5) : undefined;
      const ones = this.add.text(value >= 10 ? card.x + half : card.x, card.y - 4, String(value % 10), style).setOrigin(0.5);
      this.questionLayer.add([...(tens ? [tens] : []), ones]);
      return { tens, ones, tensValue: Math.floor(value / 10) };
    });
    const highlight = (t: Phaser.GameObjects.Text | undefined, color: string) => {
      if (!t) return;
      t.setColor(color);
      this.tweens.add({ targets: t, scale: 1.18, duration: 220, ease: 'Back.easeOut' });
    };
    const dim = (t: Phaser.GameObjects.Text | undefined) => {
      if (!t) return;
      t.setColor('#94a3b8');
      this.tweens.add({ targets: t, scale: 1, duration: 180 });
    };

    step('tens');
    digits.forEach((d) => highlight(d.tens, '#ea580c'));
    say(['q.compare.tens'], () => {
      if (digits[0].tensValue !== digits[1].tensValue) {
        say(this.answerVoiceKeys(q), () => this.scheduleQuestionTimer(220, finish));
        return;
      }
      step('ones');
      digits.forEach((d) => {
        dim(d.tens);
        highlight(d.ones, '#2563eb');
      });
      say(['q.compare.ones', ...this.answerVoiceKeys(q)], () => this.scheduleQuestionTimer(220, finish));
    });
  }
}
