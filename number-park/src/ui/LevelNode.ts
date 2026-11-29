import Phaser from 'phaser';
import { FONT_NUMBER, HOVER_SPEAK_DELAY_MS } from '../config';
import { AudioManager } from '../core/AudioManager';

/** §3.1 关卡点的 5 种状态。 */
export type LevelNodeState = 'cleared' | 'unlocked' | 'current' | 'locked' | 'soon';

const RADIUS = 75;
/** 点击区 160×160（≥ 140，§1.2）。 */
const HIT_SIZE = 160;

const STYLE: Record<LevelNodeState, { fill: number; shadow: number; text: string }> = {
  cleared: { fill: 0x4ade80, shadow: 0x16a34a, text: '#ffffff' },
  unlocked: { fill: 0x38bdf8, shadow: 0x0284c7, text: '#ffffff' },
  current: { fill: 0xff9f1c, shadow: 0xd97706, text: '#ffffff' },
  locked: { fill: 0xcbd5e1, shadow: 0x94a3b8, text: '#64748b' },
  soon: { fill: 0xcbd5e1, shadow: 0x94a3b8, text: '#64748b' },
};

export interface LevelNodeOptions {
  level: number;
  state: LevelNodeState;
  /** 返回 false 时忽略悬停和点击（地图动画期间）。 */
  canInteract: () => boolean;
  onTap: (node: LevelNode) => void;
}

/** 闯关地图上的一个关卡点：圆牌 + 数字 + 右上角徽标（对号或锁）。 */
export class LevelNode extends Phaser.GameObjects.Container {
  public readonly level: number;
  public nodeState: LevelNodeState;
  /** 右上角徽标（对号或锁）；没有徽标时为 undefined。 */
  public badge?: Phaser.GameObjects.Container;

  private readonly disc: Phaser.GameObjects.Graphics;
  private readonly numberText: Phaser.GameObjects.Text;
  private readonly opts: LevelNodeOptions;
  private hoverTimer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene, x: number, y: number, opts: LevelNodeOptions) {
    super(scene, x, y);
    this.opts = opts;
    this.level = opts.level;
    this.nodeState = opts.state;

    this.disc = scene.add.graphics();
    this.numberText = scene.add
      .text(0, -4, String(opts.level), {
        fontFamily: FONT_NUMBER,
        fontSize: '88px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.add([this.disc, this.numberText]);
    this.setNodeState(opts.state);

    this.setSize(HIT_SIZE, HIT_SIZE);
    this.setInteractive({ useHandCursor: true });
    this.on('pointerover', this.handleOver, this);
    this.on('pointerout', this.handleOut, this);
    this.on('pointerup', this.handleUp, this);
    scene.add.existing(this);
  }

  isPlayable(): boolean {
    return this.nodeState === 'cleared' || this.nodeState === 'unlocked' || this.nodeState === 'current';
  }

  setNodeState(state: LevelNodeState): this {
    this.nodeState = state;
    const style = STYLE[state];
    this.disc.clear();
    this.disc.fillStyle(style.shadow, 1);
    this.disc.fillCircle(0, 8, RADIUS);
    this.disc.fillStyle(style.fill, 1);
    this.disc.fillCircle(0, 0, RADIUS);
    this.disc.lineStyle(7, 0xffffff, 1);
    this.disc.strokeCircle(0, 0, RADIUS);
    this.numberText.setColor(style.text);

    this.badge?.destroy();
    this.badge = undefined;
    if (state === 'cleared') this.badge = this.createCheckBadge();
    else if (state === 'locked' || state === 'soon') this.badge = this.createLockBadge();
    if (this.badge) this.add(this.badge);
    return this;
  }

  /** 点锁：锁晃一下。 */
  shakeLock(times = 1): Phaser.Tweens.Tween | undefined {
    if (!this.badge) return undefined;
    this.scene.tweens.killTweensOf(this.badge);
    this.badge.setAngle(0);
    return this.scene.tweens.add({
      targets: this.badge,
      angle: { from: -16, to: 16 },
      duration: 100,
      yoyo: true,
      repeat: times * 2 - 1,
      ease: 'Sine.easeInOut',
      onComplete: () => this.badge?.setAngle(0),
    });
  }

  private createCheckBadge(): Phaser.GameObjects.Container {
    const badge = this.scene.add.container(54, -54);
    const g = this.scene.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(0, 0, 30);
    g.lineStyle(9, 0x16a34a, 1);
    g.beginPath();
    g.moveTo(-14, 0);
    g.lineTo(-4, 11);
    g.lineTo(15, -11);
    g.strokePath();
    badge.add(g);
    return badge;
  }

  private createLockBadge(): Phaser.GameObjects.Container {
    const badge = this.scene.add.container(54, -54);
    const g = this.scene.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(0, 0, 30);
    // 锁梁
    g.lineStyle(6, 0x475569, 1);
    g.beginPath();
    g.arc(0, -4, 10, Math.PI, 0, false);
    g.strokePath();
    g.lineBetween(-10, -4, -10, 2);
    g.lineBetween(10, -4, 10, 2);
    // 锁身
    g.fillStyle(0x475569, 1);
    g.fillRoundedRect(-15, 0, 30, 22, 5);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(0, 10, 4);
    badge.add(g);
    return badge;
  }

  private clearHoverTimer(): void {
    this.hoverTimer?.remove(false);
    this.hoverTimer = undefined;
  }

  private handleOver(): void {
    if (!this.opts.canInteract()) return;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({ targets: this, scale: 1.06, duration: 120, ease: 'Back.easeOut' });
    this.clearHoverTimer();
    const key = `map.level.${this.level}`;
    this.hoverTimer = this.scene.time.delayedCall(HOVER_SPEAK_DELAY_MS, () => {
      if (this.scene && this.opts.canInteract()) {
        AudioManager.get(this.scene).playImmediate(key, { isHover: true });
      }
    });
  }

  private handleOut(): void {
    this.clearHoverTimer();
    if (!this.scene) return;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({ targets: this, scale: 1, duration: 120, ease: 'Sine.easeOut' });
  }

  private handleUp(): void {
    this.clearHoverTimer();
    if (!this.opts.canInteract()) return;
    AudioManager.get(this.scene).playSfx('sfx.click');
    this.opts.onTap(this);
  }

  override destroy(fromScene?: boolean): void {
    this.clearHoverTimer();
    super.destroy(fromScene);
  }
}
