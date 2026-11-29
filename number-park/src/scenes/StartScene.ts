import Phaser from 'phaser';
import { FONT_NUMBER, FONT_UI, PARENT_GEAR_HOLD_MS, REGISTRY_KEYS, SCENE_KEYS } from '../config';
import { AudioManager } from '../core/AudioManager';
import type { ThemeRegistry } from '../core/ThemeRegistry';
import { BigButton } from '../ui/BigButton';

/** 开始页：一个大大的“开始”按钮与主角，点击后解锁音频并尝试进入全屏。 */
export class StartScene extends Phaser.Scene {
  public startButton?: BigButton;
  /** §7 家长入口：右下角小齿轮（v2.4 调大调清楚），长按 3 秒进入家长页。 */
  public gearButton?: BigButton;
  public gearHoldProgress = 0;

  private gearRing?: Phaser.GameObjects.Graphics;
  private gearHoldTimer?: Phaser.Time.TimerEvent;
  private gearHoldStart = 0;

  constructor() {
    super(SCENE_KEYS.START);
  }

  create(): void {
    const { width, height } = this.scale;
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    const defaultTheme = themes.getDefaultTheme();

    this.add.image(width / 2, height / 2, `${defaultTheme.id}-bg`).setDisplaySize(width, height);

    // 装饰数字泡泡，营造轻松数感氛围
    const badges = [
      { x: 260, y: 260, n: '1', col: 0xffb703 },
      { x: 1660, y: 270, n: '2', col: 0x4cc9f0 },
      { x: 310, y: 780, n: '3', col: 0x80ed99 },
      { x: 1610, y: 770, n: '4', col: 0xff8fab },
    ];
    for (const b of badges) {
      const bubble = this.add.container(b.x, b.y);
      const g = this.add.graphics();
      g.fillStyle(b.col, 0.9);
      g.fillCircle(0, 0, 62);
      g.lineStyle(6, 0xffffff, 0.95);
      g.strokeCircle(0, 0, 62);
      const t = this.add
        .text(0, -2, b.n, {
          fontFamily: FONT_NUMBER,
          fontSize: '64px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      bubble.add([g, t]);
      this.tweens.add({
        targets: bubble,
        y: b.y - 14,
        duration: 1800 + b.x * 0.4,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // 主标题
    this.add
      .text(width / 2, 185, '数感乐园', {
        fontFamily: FONT_UI,
        fontSize: '112px',
        fontStyle: 'bold',
        color: '#1e3a5f',
        stroke: '#ffffff',
        strokeThickness: 16,
      })
      .setOrigin(0.5);

    // 中央超大开始按钮（含主角 + 播放图标 + “开始”）
    const btn = new BigButton(this, {
      x: width / 2,
      y: 590,
      width: 460,
      height: 390,
      radius: 64,
      fillColor: 0xff9f1c,
      shadowColor: 0xd97706,
      borderColor: 0xffffff,
      borderWidth: 10,
      onClick: () => this.enterGame(),
    });
    this.startButton = btn;

    const mascot = this.add.image(0, -56, `${defaultTheme.id}-mascot-idle`).setDisplaySize(210, 210);
    this.tweens.add({
      targets: mascot,
      y: -68,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const playRow = this.add.graphics();
    playRow.fillStyle(0xffffff, 1);
    playRow.fillTriangle(-92, 74, -92, 128, -42, 101);

    const startLabel = this.add
      .text(38, 100, '开始', {
        fontFamily: FONT_UI,
        fontSize: '76px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    btn.add([mascot, playRow, startLabel]);

    this.input.keyboard?.once('keydown-SPACE', () => this.enterGame());
    this.input.keyboard?.once('keydown-ENTER', () => this.enterGame());

    this.createParentGear(width, height);
    this.events.once('shutdown', () => this.cancelGearHold());
  }

  /** §7 家长入口：右下角小齿轮，长按 PARENT_GEAR_HOLD_MS（3 秒）才触发，期间显示进度圈。 */
  private createParentGear(width: number, height: number): void {
    // BigButton 最小 140×140，整体缩到 0.52 → 显示直径约 72px，不透明，白底深灰齿轮
    const gear = new BigButton(this, {
      x: width - 110,
      y: height - 90,
      width: 140,
      height: 140,
      radius: 70,
      fillColor: 0xffffff,
      shadowColor: 0xcbd5e1,
      borderColor: 0x94a3b8,
      borderWidth: 6,
      onClick: () => {
        /* 单击不进入家长页，必须长按 */
      },
    });
    gear.setScale(0.52);

    const icon = this.add.graphics();
    icon.fillStyle(0x475569, 1);
    icon.fillCircle(0, 0, 40);
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      icon.fillRect(Math.cos(ang) * 42 - 10, Math.sin(ang) * 42 - 10, 20, 20);
    }
    icon.fillStyle(0xffffff, 1);
    icon.fillCircle(0, 0, 17);
    gear.add(icon);

    this.gearRing = this.add
      .graphics()
      .setPosition(width - 110, height - 90)
      .setVisible(false);
    this.gearButton = gear;
    this.gearHoldProgress = 0;

    // BigButton 的单击会在 pointerup 触发；长按逻辑挂在外层容器的 pointer 事件上
    // 悬停放大会把缩放改成 1.05，一并去掉，齿轮保持约 72px
    gear.off('pointerover');
    gear.off('pointerout');
    gear.off('pointerdown');
    gear.off('pointerup');
    gear.on('pointerdown', () => this.beginGearHold(), this);
    gear.on('pointerout', () => this.cancelGearHold(), this);
    gear.on('pointerup', () => this.cancelGearHold(), this);
  }

  private beginGearHold(): void {
    this.cancelGearHold();
    this.gearHoldStart = this.time.now;
    this.gearRing?.clear().setVisible(true);
    const ring = this.gearRing!;
    const radius = 44;

    this.gearHoldTimer = this.time.addEvent({
      delay: 50,
      repeat: Math.ceil(PARENT_GEAR_HOLD_MS / 50),
      callback: () => {
        const elapsed = this.time.now - this.gearHoldStart;
        const progress = Math.min(1, elapsed / PARENT_GEAR_HOLD_MS);
        this.gearHoldProgress = progress;
        ring.clear();
        ring.lineStyle(6, 0x38bdf8, 1);
        ring.beginPath();
        ring.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress, false);
        ring.strokePath();
        if (progress >= 1) {
          this.cancelGearHold();
          this.openParentPage();
        }
      },
    });
  }

  private cancelGearHold(): void {
    this.gearHoldTimer?.remove(false);
    this.gearHoldTimer = undefined;
    this.gearHoldProgress = 0;
    this.gearRing?.clear().setVisible(false);
  }

  private openParentPage(): void {
    AudioManager.get(this).playSfx('sfx.click');
    this.scene.stop().start(SCENE_KEYS.PARENT, { returnTo: SCENE_KEYS.START });
  }

  private enterGame(): void {
    AudioManager.get(this).unlock();
    try {
      if (!this.scale.isFullscreen) {
        this.scale.startFullscreen();
      }
    } catch {
      // 无头测试或浏览器限制时静默跳过全屏请求
    }
    this.scene.start(SCENE_KEYS.THEME_SELECT);
  }
}
