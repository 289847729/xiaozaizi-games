import Phaser from 'phaser';
import { FONT_UI, HOVER_SPEAK_DELAY_MS, MIN_HIT_SIZE } from '../config';
import { AudioManager } from '../core/AudioManager';

export interface BigButtonOptions {
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  fillColor?: number;
  shadowColor?: number;
  borderColor?: number;
  borderWidth?: number;
  label?: string;
  labelColor?: string;
  fontSize?: number;
  labelOffsetY?: number;
  hoverAudioKey?: string;
  onClick?: () => void;
}

/** 圆润高对比度大按钮：强制 ≥ 140×140 点击区，支持悬停 300ms 语音朗读。 */
export class BigButton extends Phaser.GameObjects.Container {
  public readonly hitWidth: number;
  public readonly hitHeight: number;
  public hoverAudioKey?: string;

  private readonly bgGraphics: Phaser.GameObjects.Graphics;
  private readonly opts: Required<
    Pick<
      BigButtonOptions,
      'radius' | 'fillColor' | 'shadowColor' | 'borderColor' | 'borderWidth'
    >
  >;
  private labelText?: Phaser.GameObjects.Text;
  private hoverTimer?: Phaser.Time.TimerEvent;
  private disabled = false;
  private onClick?: () => void;

  constructor(scene: Phaser.Scene, options: BigButtonOptions) {
    super(scene, options.x, options.y);

    this.hitWidth = Math.max(MIN_HIT_SIZE, options.width ?? 260);
    this.hitHeight = Math.max(MIN_HIT_SIZE, options.height ?? 160);
    this.hoverAudioKey = options.hoverAudioKey;
    this.onClick = options.onClick;

    this.opts = {
      radius: options.radius ?? 36,
      fillColor: options.fillColor ?? 0xff9f1c,
      shadowColor: options.shadowColor ?? 0xd97706,
      borderColor: options.borderColor ?? 0xffffff,
      borderWidth: options.borderWidth ?? 6,
    };

    this.bgGraphics = scene.add.graphics();
    this.drawBackground(this.opts.fillColor, this.opts.borderColor);
    this.add(this.bgGraphics);

    if (options.label) {
      this.labelText = scene.add
        .text(0, options.labelOffsetY ?? 0, options.label, {
          fontFamily: FONT_UI,
          fontSize: `${options.fontSize ?? 44}px`,
          fontStyle: 'bold',
          color: options.labelColor ?? '#ffffff',
          align: 'center',
        })
        .setOrigin(0.5);
      this.add(this.labelText);
    }

    this.setSize(this.hitWidth, this.hitHeight);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', this.handleOver, this);
    this.on('pointerout', this.handleOut, this);
    this.on('pointerdown', this.handleDown, this);
    this.on('pointerup', this.handleUp, this);

    scene.add.existing(this);
  }

  private drawBackground(fill: number, border: number): void {
    const w = this.hitWidth;
    const h = this.hitHeight;
    const r = Math.min(this.opts.radius, w / 2, h / 2);

    this.bgGraphics.clear();
    // 底部柔和立体阴影
    this.bgGraphics.fillStyle(this.opts.shadowColor, 1);
    this.bgGraphics.fillRoundedRect(-w / 2, -h / 2 + 10, w, h, r);
    // 主体圆角矩形
    this.bgGraphics.fillStyle(fill, 1);
    this.bgGraphics.fillRoundedRect(-w / 2, -h / 2, w, h, r);
    // 白色描边
    if (this.opts.borderWidth > 0) {
      this.bgGraphics.lineStyle(this.opts.borderWidth, border, 0.95);
      this.bgGraphics.strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    }
  }

  private clearHoverTimer(): void {
    if (this.hoverTimer) {
      this.hoverTimer.remove(false);
      this.hoverTimer = undefined;
    }
  }

  private handleOver(): void {
    if (this.disabled) return;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      scale: 1.05,
      duration: 120,
      ease: 'Back.easeOut',
    });

    this.clearHoverTimer();
    if (this.hoverAudioKey) {
      const key = this.hoverAudioKey;
      this.hoverTimer = this.scene.time.delayedCall(HOVER_SPEAK_DELAY_MS, () => {
        if (!this.disabled && this.scene) {
          AudioManager.get(this.scene).playImmediate(key, { isHover: true });
        }
      });
    }
  }

  private handleOut(): void {
    this.clearHoverTimer();
    if (this.disabled) return;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      scale: 1,
      duration: 120,
      ease: 'Sine.easeOut',
    });
  }

  private handleDown(): void {
    if (this.disabled) return;
    this.clearHoverTimer();
    this.scene.tweens.killTweensOf(this);
    this.setScale(0.95);
  }

  private handleUp(): void {
    if (this.disabled) return;
    this.setScale(1.03);
    AudioManager.get(this.scene).playSfx('sfx.click');
    this.onClick?.();
  }

  setLabel(text: string): this {
    this.labelText?.setText(text);
    return this;
  }

  setDisabled(disabled: boolean): this {
    this.disabled = disabled;
    this.clearHoverTimer();
    this.setAlpha(disabled ? 0.5 : 1);
    if (this.input) {
      this.input.enabled = !disabled;
    }
    return this;
  }

  override destroy(fromScene?: boolean): void {
    this.clearHoverTimer();
    super.destroy(fromScene);
  }
}
