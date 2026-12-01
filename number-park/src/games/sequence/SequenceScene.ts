import Phaser from 'phaser';
import { FONT_NUMBER, SCENE_KEYS } from '../../config';
import { AudioManager, playVoiceWithFallback } from '../../core/AudioManager';
import { NumberCard } from '../../ui/NumberCard';
import { RoundScene } from '../shared/RoundScene';
import type { GameId, SequenceQuestion } from '../types';
import { generateSequenceRound, sequenceSignature, STONE_COUNT } from './generator';

const STONE_Y = 500;
const STONE_XS = Array.from({ length: STONE_COUNT }, (_, i) => 500 + i * 255);
const STONE_SIZE = 220;
const MASCOT_START = { x: 220, y: 470 };
const CARD_XS = [650, 960, 1270] as const;
const CARD_Y = 860;

interface StoneRef {
  pad: Phaser.GameObjects.Image;
  text: Phaser.GameObjects.Text;
  value: number | null;
}

/** §4.3 数字接龙：5 片荷叶上是连续的数，空着的那片是几？ */
export class SequenceScene extends RoundScene<SequenceQuestion> {
  protected readonly gameId: GameId = 'sequence';
  public stones: StoneRef[] = [];
  /** 讲解进行到第几步（测试和截图用）。 */
  public demoStep?: string;
  /** 答对后主角跳过的荷叶数（测试用）。 */
  public hopCount = 0;

  constructor() {
    super(SCENE_KEYS.SEQUENCE);
  }

  protected mascotPosition(): { x: number; y: number } {
    return MASCOT_START;
  }

  protected generateRound(level: number): SequenceQuestion[] {
    return generateSequenceRound(level, Math.random, this.progress.getLastRound('sequence'));
  }

  protected signature(q: SequenceQuestion): string {
    return sequenceSignature(q);
  }

  protected answerOf(q: SequenceQuestion): number {
    return q.answer;
  }

  protected questionVoiceKeys(q: SequenceQuestion): string[] {
    return [q.level >= 6 ? `q.sequence.tens.${this.theme.id}` : `q.sequence.${this.theme.id}`];
  }

  /** 读数在主角跳荷叶时已经完成，这里不再读。 */
  protected answerVoiceKeys(): string[] {
    return [];
  }

  protected renderQuestion(q: SequenceQuestion): void {
    this.demoStep = undefined;
    this.hopCount = 0;
    this.stones = [];
    this.mascot.setPosition(MASCOT_START.x, MASCOT_START.y);

    // 路面：河（默认）、马路（汽车）、星河（太空）
    const lane = this.add.graphics();
    const kind = this.theme.sequenceLane ?? 'river';
    const [fill, border] = kind === 'road' ? [0x4b5563, 0x374151] : kind === 'sky' ? [0x1e1b4b, 0xa78bfa] : [0x7dd3fc, 0x38bdf8];
    lane.fillStyle(fill, 0.95);
    lane.fillRoundedRect(330, STONE_Y - 150, 1560, 300, 60);
    lane.lineStyle(6, border, 0.9);
    lane.strokeRoundedRect(330, STONE_Y - 150, 1560, 300, 60);
    if (kind === 'road') {
      lane.fillStyle(0xfacc15, 1); // 中间的黄色虚线
      for (let x = 380; x < 1840; x += 110) lane.fillRect(x, STONE_Y + 124, 60, 10);
    } else if (kind === 'sky') {
      lane.fillStyle(0xfde68a, 0.9); // 星河里的小星点
      for (let x = 380; x < 1840; x += 70) lane.fillCircle(x, STONE_Y + ((x * 37) % 250) - 125, 3 + ((x / 70) % 3));
    } else {
      lane.lineStyle(5, 0xe0f2fe, 0.9);
      for (let x = 400; x < 1840; x += 120) {
        lane.beginPath();
        lane.arc(x, STONE_Y + 118, 22, Math.PI * 1.1, Math.PI * 1.9, false);
        lane.strokePath();
      }
    }
    this.questionLayer.add(lane);

    q.stones.forEach((value, i) => {
      const pad = this.add.image(STONE_XS[i], STONE_Y, `${this.theme.id}-path`).setDisplaySize(STONE_SIZE, STONE_SIZE);
      const text = this.add
        .text(STONE_XS[i], STONE_Y + 4, value === null ? '?' : String(value), {
          fontFamily: FONT_NUMBER,
          fontSize: '96px',
          fontStyle: 'bold',
          color: value === null ? '#f59e0b' : '#1e3a5f',
        })
        .setOrigin(0.5);
      this.questionLayer.add([pad, text]);
      this.stones.push({ pad, text, value });
    });

    const primary = Phaser.Display.Color.HexStringToColor(this.theme.palette.primary).color;
    this.optionCards = q.options.map((value, idx) => {
      const card = new NumberCard(this, {
        x: CARD_XS[idx],
        y: CARD_Y,
        value,
        width: 220,
        height: 210,
        accentColor: primary,
        onSelect: (v, c) => this.handleOptionSelect(v, c),
      });
      card.setVisible(false);
      this.questionLayer.add(card);
      return card;
    });
  }

  /** 防猜题：题目语音播完后数字卡才弹出来。 */
  protected revealOptions(): void {
    this.optionCards.forEach((card, idx) => {
      card.setVisible(true).setScale(0.3);
      this.tweens.add({ targets: card, scale: 1, delay: idx * 55, duration: 200, ease: 'Back.easeOut' });
    });
  }

  /** 答对：数字卡飞进空着的荷叶，主角一片一片跳过去，每跳一片读一个数。 */
  protected playCorrectExtra(q: SequenceQuestion, card: NumberCard): Promise<void> {
    const gap = q.stones.indexOf(null);
    const audio = AudioManager.get(this);
    const token = this.questionToken;
    return new Promise<void>((resolve) => {
      const ok = () => this.isCurrent(token);
      this.time.delayedCall(350, () => {
        if (!ok()) return resolve();
        this.tweens.add({
          targets: card,
          x: STONE_XS[gap],
          y: STONE_Y,
          scale: 0.5,
          alpha: 0,
          duration: 380,
          ease: 'Sine.easeIn',
          onComplete: () => {
            if (!ok()) return resolve();
            const stone = this.stones[gap];
            stone.text.setText(String(q.answer)).setColor('#16a34a');
            this.tweens.add({ targets: stone.text, scale: 1.25, duration: 160, yoyo: true });
            const values = q.stones.map((v) => v ?? q.answer);
            const hop = (i: number) => {
              if (!ok()) return resolve();
              if (i >= values.length) return resolve();
              const x = STONE_XS[i];
              this.tweens.add({ targets: this.mascot, x, duration: 300, ease: 'Sine.easeInOut' });
              this.tweens.add({
                targets: this.mascot,
                y: STONE_Y - 250,
                duration: 150,
                yoyo: true,
                ease: 'Quad.easeOut',
                onComplete: () => this.mascot.setY(STONE_Y - 155),
              });
              this.hopCount = i + 1;
              const timer = playVoiceWithFallback(this, audio, `num.${values[i]}`, () => hop(i + 1));
              this.questionTimers.push(timer);
            };
            hop(0);
          },
        });
      });
    });
  }

  /** 讲解：从第一片开始逐个读数，读到空位时空位放大一下停住；空位是第一片时读后面 4 片。 */
  protected runDemo(q: SequenceQuestion, isCancelled: () => boolean, done: () => void): void {
    const audio = AudioManager.get(this);
    const gap = q.stones.indexOf(null);
    const order = gap === 0 ? [1, 2, 3, 4] : Array.from({ length: gap }, (_, i) => i);
    this.demoStep = 'read';
    const read = (k: number) => {
      if (isCancelled()) return;
      if (k >= order.length) {
        this.demoStep = 'gap';
        const stone = this.stones[gap];
        this.tweens.add({ targets: [stone.pad, stone.text], scale: '*=1.2', duration: 260, yoyo: true, repeat: 1 });
        this.scheduleQuestionTimer(1100, () => {
          if (isCancelled()) return;
          this.demoStep = 'done';
          done();
        });
        return;
      }
      const stone = this.stones[order[k]];
      stone.text.setColor('#ea580c');
      this.tweens.add({ targets: stone.text, scale: 1.25, duration: 180, yoyo: true });
      const timer = playVoiceWithFallback(this, audio, `num.${stone.value}`, () => {
        stone.text.setColor('#1e3a5f');
        this.scheduleQuestionTimer(120, () => read(k + 1));
      });
      this.questionTimers.push(timer);
    };
    read(0);
  }
}
