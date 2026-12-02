import Phaser from 'phaser';
import { FONT_NUMBER, FONT_UI, REGISTRY_KEYS, SCENE_KEYS } from '../config';
import { REST_LOCK_MS, type PlayTimer } from '../core/PlayTimer';
import { AudioManager } from '../core/AudioManager';
import type { ProgressStore } from '../core/ProgressStore';
import type { ThemeRegistry } from '../core/ThemeRegistry';
import { BigButton } from '../ui/BigButton';
import { ParentGear } from '../ui/ParentGear';

/** 开始页：一个大大的“开始”按钮与主角，点击后解锁音频并尝试进入全屏。 */
export class StartScene extends Phaser.Scene {
  public startButton?: BigButton;
  /** §7 家长入口：右下角齿轮（v2.6 再调大，单击有提示），长按 3 秒进入家长页。 */
  public parentGear?: ParentGear;
  get gearButton(): BigButton | undefined {
    return this.parentGear?.button;
  }
  get gearHoldProgress(): number {
    return this.parentGear?.holdProgress ?? 0;
  }

  constructor() {
    super(SCENE_KEYS.START);
  }

  /** M7：休息锁定中（试玩测试用）。 */
  public resting = false;
  private restLayer?: Phaser.GameObjects.Container;

  create(data?: { rest?: boolean }): void {
    const { width, height } = this.scale;
    this.resting = false;
    const timer = this.game.registry.get(REGISTRY_KEYS.PLAY_TIMER) as PlayTimer | undefined;
    timer?.stopSession();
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

    // 用 on 而不是 once：休息锁定时按键会被忽略，解锁后还要能用
    this.input.keyboard?.on('keydown-SPACE', () => this.enterGame());
    this.input.keyboard?.on('keydown-ENTER', () => this.enterGame());

    this.parentGear = new ParentGear(this, { x: width - 110, y: height - 100, returnTo: SCENE_KEYS.START });

    const remaining = timer?.restRemainingMs() ?? 0;
    if (remaining > 0) this.showRest(!!data?.rest);
  }

  /**
   * §7 休息锁定（M7，用户确认）：主角 + 1 分钟倒计时圆环，“开始”变灰点不了，到时间自动恢复。
   * 家长齿轮照常能用。
   */
  private showRest(justStarted: boolean): void {
    const { width } = this.scale;
    this.resting = true;
    this.startButton?.setDisabled(true);
    const audio = AudioManager.get(this);
    if (justStarted) audio.playSequence(['rest.eyes']);

    const cx = width / 2;
    const cy = 590;
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 0.92);
    bg.fillRoundedRect(-360, -250, 720, 500, 60);
    const store = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    const mascot = this.add.image(0, -40, `${store.getDefaultTheme().id}-mascot-think`).setDisplaySize(200, 200);
    const ring = this.add.graphics();
    const label = this.add
      .text(0, 160, '休息一下眼睛吧', { fontFamily: FONT_UI, fontSize: '56px', fontStyle: 'bold', color: '#1e3a5f' })
      .setOrigin(0.5);
    this.restLayer = this.add.container(cx, cy, [bg, ring, mascot, label]).setDepth(30);

    const timerRef = this.game.registry.get(REGISTRY_KEYS.PLAY_TIMER) as PlayTimer;
    const draw = () => {
      const left = timerRef.restRemainingMs();
      const p = left / REST_LOCK_MS;
      ring.clear();
      ring.lineStyle(18, 0xe2e8f0, 1);
      ring.strokeCircle(0, -40, 130);
      ring.lineStyle(18, 0x38bdf8, 1);
      ring.beginPath();
      ring.arc(0, -40, 130, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p, false);
      ring.strokePath();
      if (left <= 0) this.endRest();
    };
    draw();
    const ev = this.time.addEvent({ delay: 250, loop: true, callback: draw });
    this.events.once('shutdown', () => ev.remove(false));
  }

  private endRest(): void {
    if (!this.resting) return;
    this.resting = false;
    (this.game.registry.get(REGISTRY_KEYS.PROGRESS) as ProgressStore).setRestUntil(0);
    this.restLayer?.destroy(true);
    this.restLayer = undefined;
    this.startButton?.setDisabled(false);
    AudioManager.get(this).playSequence(['rest.done']);
  }

  private enterGame(): void {
    if (this.resting) return;
    AudioManager.get(this).unlock();
    (this.game.registry.get(REGISTRY_KEYS.PLAY_TIMER) as PlayTimer | undefined)?.startSession();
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
