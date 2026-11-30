import Phaser from 'phaser';
import { FONT_NUMBER, HOVER_SPEAK_DELAY_MS, MIN_HIT_SIZE } from '../config';
import { AudioManager } from '../core/AudioManager';

export type NumberCardState = 'normal' | 'selected' | 'disabled' | 'glow';

export interface NumberCardOptions {
  x: number;
  y: number;
  value: number;
  width?: number;
  height?: number;
  accentColor?: number;
  /** 数字字号；缺省按卡片大小取 96 或 118。 */
  fontSize?: number;
  onSelect?: (value: number, card: NumberCard) => void;
}

/** 数字卡组件：字号 ≥ 96px，点击区 ≥ 140×140，鼠标悬停超过 300ms 自动读数字。 */
export class NumberCard extends Phaser.GameObjects.Container {
  public readonly value: number;
  public readonly cardWidth: number;
  public readonly cardHeight: number;

  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly glowRing: Phaser.GameObjects.Graphics;
  private readonly numText: Phaser.GameObjects.Text;
  private readonly accentColor: number;
  private readonly baseX: number;
  private onSelect?: (value: number, card: NumberCard) => void;
  private hoverTimer?: Phaser.Time.TimerEvent;
  private glowTween?: Phaser.Tweens.Tween;
  private cardState: NumberCardState = 'normal';

  constructor(scene: Phaser.Scene, options: NumberCardOptions) {
    super(scene, options.x, options.y);

    this.value = options.value;
    this.baseX = options.x;
    this.cardWidth = Math.max(MIN_HIT_SIZE, options.width ?? 220);
    this.cardHeight = Math.max(MIN_HIT_SIZE, options.height ?? 240);
    this.accentColor = options.accentColor ?? 0x3b82f6;
    this.onSelect = options.onSelect;

    this.glowRing = scene.add.graphics().setVisible(false);
    this.bg = scene.add.graphics();
    this.drawCard(0xfffdf7, this.accentColor, 6);

    const fontSize = options.fontSize ?? (this.value >= 100 || this.cardHeight <= 170 ? 96 : 118);
    this.numText = scene.add
      .text(0, -4, String(this.value), {
        fontFamily: FONT_NUMBER,
        fontSize: `${fontSize}px`,
        fontStyle: 'bold',
        color: '#1e293b',
        align: 'center',
      })
      .setOrigin(0.5);

    this.add([this.glowRing, this.bg, this.numText]);
    this.setSize(this.cardWidth, this.cardHeight);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', this.handleOver, this);
    this.on('pointerout', this.handleOut, this);
    this.on('pointerdown', this.handleDown, this);
    this.on('pointerup', this.handleUp, this);

    scene.add.existing(this);
  }

  private drawCard(fillColor: number, borderColor: number, borderWidth: number): void {
    const w = this.cardWidth;
    const h = this.cardHeight;
    const r = 32;

    this.bg.clear();
    this.bg.fillStyle(0xcbd5e1, 0.9);
    this.bg.fillRoundedRect(-w / 2, -h / 2 + 10, w, h, r);
    this.bg.fillStyle(fillColor, 1);
    this.bg.fillRoundedRect(-w / 2, -h / 2, w, h, r);
    this.bg.lineStyle(borderWidth, borderColor, 1);
    this.bg.strokeRoundedRect(-w / 2, -h / 2, w, h, r);

    this.glowRing.clear();
    this.glowRing.lineStyle(10, 0xfbbf24, 0.95);
    this.glowRing.strokeRoundedRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16, r + 6);
  }

  private clearHoverTimer(): void {
    if (this.hoverTimer) {
      this.hoverTimer.remove(false);
      this.hoverTimer = undefined;
    }
  }

  private handleOver(): void {
    if (this.cardState === 'disabled') return;
    this.scene.tweens.add({
      targets: this,
      scale: 1.06,
      duration: 120,
      ease: 'Back.easeOut',
    });

    this.clearHoverTimer();
    this.hoverTimer = this.scene.time.delayedCall(HOVER_SPEAK_DELAY_MS, () => {
      if (this.cardState !== 'disabled' && this.scene) {
        AudioManager.get(this.scene).speakNumber(this.value, undefined, { isHover: true });
      }
    });
  }

  private handleOut(): void {
    this.clearHoverTimer();
    if (this.cardState === 'disabled') return;
    this.scene.tweens.add({
      targets: this,
      scale: 1,
      duration: 120,
      ease: 'Sine.easeOut',
    });
  }

  private handleDown(): void {
    if (this.cardState === 'disabled') return;
    this.clearHoverTimer();
    this.setScale(0.94);
  }

  private handleUp(): void {
    if (this.cardState === 'disabled') return;
    this.setScale(1.03);
    AudioManager.get(this.scene).playSfx('sfx.click');
    this.onSelect?.(this.value, this);
  }

  setState(state: NumberCardState): this {
    this.cardState = state;
    this.glowTween?.stop();
    this.glowTween = undefined;
    this.glowRing.setVisible(false);

    if (state === 'disabled') {
      this.clearHoverTimer();
      this.setAlpha(0.38);
      if (this.input) this.input.enabled = false;
      this.drawCard(0xf1f5f9, 0x94a3b8, 4);
      return this;
    }

    this.setAlpha(1);
    if (this.input) this.input.enabled = true;

    if (state === 'selected') {
      this.drawCard(0xecfdf5, 0x22c55e, 8);
    } else if (state === 'glow') {
      this.drawCard(0xfffbeb, 0xf59e0b, 8);
      this.glowRing.setVisible(true);
      this.glowTween = this.scene.tweens.add({
        targets: this.glowRing,
        alpha: { from: 1, to: 0.25 },
        duration: 500,
        yoyo: true,
        repeat: -1,
      });
    } else {
      this.drawCard(0xfffdf7, this.accentColor, 6);
    }
    return this;
  }

  /** 讲解时用叠加的数字代替卡上的数字（比一比第 4 关高亮十位、个位）。 */
  setNumberAlpha(alpha: number): this {
    this.numText.setAlpha(alpha);
    return this;
  }

  setDisabled(disabled: boolean): this {
    return this.setState(disabled ? 'disabled' : 'normal');
  }

  setGlow(glow: boolean): this {
    return this.setState(glow ? 'glow' : 'normal');
  }

  /** §8.5.1 共同部分：答对时卡片放大并发金光（光圈静止，不闪烁）。 */
  celebrate(): this {
    this.setState('selected');
    this.glowRing.setAlpha(1).setVisible(true);
    this.scene.tweens.add({
      targets: this,
      scale: 1.15,
      duration: 180,
      ease: 'Back.easeOut',
    });
    return this;
  }

  /** §5.3“正确卡再闪一下”：放大再缩回一次（只改大小，不做亮度闪烁）。 */
  pulse(): this {
    this.scene.tweens.add({
      targets: this,
      scale: { from: 1, to: 1.14 },
      duration: 180,
      yoyo: true,
      ease: 'Sine.easeInOut',
      onComplete: () => this.setScale(1),
    });
    return this;
  }

  shake(): this {
    this.scene.tweens.killTweensOf(this);
    this.x = this.baseX;
    this.scene.tweens.add({
      targets: this,
      x: { from: this.baseX - 14, to: this.baseX + 14 },
      duration: 70,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        this.x = this.baseX;
      },
    });
    return this;
  }

  override destroy(fromScene?: boolean): void {
    this.clearHoverTimer();
    this.glowTween?.stop();
    super.destroy(fromScene);
  }
}
