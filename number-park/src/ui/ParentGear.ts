import Phaser from 'phaser';
import { FONT_UI, PARENT_GEAR_HOLD_MS, SCENE_KEYS } from '../config';
import { AudioManager } from '../core/AudioManager';
import { BigButton } from './BigButton';

/** 齿轮显示直径（游戏坐标，1920×1080）。v2.6 从 72px 调到 112px，家长一眼能找到。 */
export const PARENT_GEAR_SIZE = 112;
const BASE = 140; // BigButton 最小 140×140，再整体缩放到 PARENT_GEAR_SIZE

export interface ParentGearOptions {
  x: number;
  y: number;
  /** 家长页“完成”后回到哪个场景，以及带回去的数据 */
  returnTo: string;
  returnData?: Record<string, unknown>;
  /** 提示气泡在齿轮的哪一侧 */
  hintSide?: 'left' | 'below';
}

/**
 * §7 家长入口：白底齿轮，长按 PARENT_GEAR_HOLD_MS（3 秒）才进入家长页，期间显示进度圈。
 * 单击不进入，只弹出“家长请长按 3 秒”的提示，防止孩子误入，也让家长知道怎么用。
 */
export class ParentGear {
  public readonly button: BigButton;
  public holdProgress = 0;
  /** 最近一次单击是否弹出了提示（试玩测试用） */
  public hintShown = false;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly hint: Phaser.GameObjects.Container;
  private holdTimer?: Phaser.Time.TimerEvent;
  private hintTimer?: Phaser.Time.TimerEvent;
  private holdStart = 0;

  constructor(private readonly scene: Phaser.Scene, private readonly opts: ParentGearOptions) {
    const { x, y } = opts;
    const gear = new BigButton(scene, {
      x,
      y,
      width: BASE,
      height: BASE,
      radius: BASE / 2,
      fillColor: 0xffffff,
      shadowColor: 0x94a3b8,
      borderColor: 0x475569,
      borderWidth: 8,
    });
    gear.setScale(PARENT_GEAR_SIZE / BASE).setDepth(40);

    const icon = scene.add.graphics();
    icon.fillStyle(0x334155, 1);
    icon.fillCircle(0, 0, 40);
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      icon.fillRect(Math.cos(ang) * 42 - 10, Math.sin(ang) * 42 - 10, 20, 20);
    }
    icon.fillStyle(0xffffff, 1);
    icon.fillCircle(0, 0, 17);
    gear.add(icon);
    this.button = gear;

    this.ring = scene.add.graphics().setPosition(x, y).setDepth(41).setVisible(false);
    this.hint = this.createHint();

    // BigButton 自带的悬停放大和单击都去掉，改成自己的长按逻辑
    gear.off('pointerover');
    gear.off('pointerout');
    gear.off('pointerdown');
    gear.off('pointerup');
    gear.on('pointerdown', () => this.beginHold());
    gear.on('pointerout', () => this.cancelHold());
    gear.on('pointerup', () => {
      const released = this.holdTimer && this.holdProgress < 1;
      this.cancelHold();
      if (released) this.showHint();
    });
    scene.events.once('shutdown', () => {
      this.cancelHold();
      this.hintTimer?.remove(false);
    });
  }

  private createHint(): Phaser.GameObjects.Container {
    const { x, y, hintSide = 'left' } = this.opts;
    const label = this.scene.add
      .text(0, 0, '家长请长按 3 秒', { fontFamily: FONT_UI, fontSize: '36px', fontStyle: 'bold', color: '#1e3a5f' })
      .setOrigin(0.5);
    const w = label.width + 56;
    const h = 72;
    const bg = this.scene.add.graphics();
    bg.fillStyle(0xffffff, 0.97);
    bg.lineStyle(4, 0x475569, 1);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 24);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 24);
    const offset = PARENT_GEAR_SIZE / 2 + 24;
    const pos = hintSide === 'below' ? { x: x - w / 2 + PARENT_GEAR_SIZE / 2, y: y + offset + h / 2 } : { x: x - offset - w / 2, y };
    return this.scene.add.container(pos.x, pos.y, [bg, label]).setDepth(41).setVisible(false);
  }

  private showHint(): void {
    this.hintShown = true;
    this.hint.setVisible(true);
    this.hintTimer?.remove(false);
    this.hintTimer = this.scene.time.delayedCall(2500, () => this.hint.setVisible(false));
  }

  private beginHold(): void {
    this.cancelHold();
    this.hint.setVisible(false);
    this.holdStart = this.scene.time.now;
    this.ring.clear().setVisible(true);
    const radius = PARENT_GEAR_SIZE / 2 + 8;
    this.holdTimer = this.scene.time.addEvent({
      delay: 50,
      repeat: Math.ceil(PARENT_GEAR_HOLD_MS / 50),
      callback: () => {
        const progress = Math.min(1, (this.scene.time.now - this.holdStart) / PARENT_GEAR_HOLD_MS);
        this.holdProgress = progress;
        this.ring.clear();
        this.ring.lineStyle(8, 0x38bdf8, 1);
        this.ring.beginPath();
        this.ring.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress, false);
        this.ring.strokePath();
        if (progress >= 1) {
          this.cancelHold();
          this.open();
        }
      },
    });
  }

  private cancelHold(): void {
    this.holdTimer?.remove(false);
    this.holdTimer = undefined;
    this.holdProgress = 0;
    this.ring.clear().setVisible(false);
  }

  private open(): void {
    AudioManager.get(this.scene).playSfx('sfx.click');
    this.scene.scene.stop().start(SCENE_KEYS.PARENT, {
      returnTo: this.opts.returnTo,
      returnData: this.opts.returnData,
    });
  }
}
