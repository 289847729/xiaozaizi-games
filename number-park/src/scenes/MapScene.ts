import Phaser from 'phaser';
import { FONT_UI, MUSIC_CONFIG, REGISTRY_KEYS, SCENE_KEYS } from '../config';
import { AudioManager, playVoiceWithFallback } from '../core/AudioManager';
import { levelNodeState, type DifficultyEngine } from '../core/DifficultyEngine';
import type { ProgressStore } from '../core/ProgressStore';
import type { ThemeRegistry } from '../core/ThemeRegistry';
import type { GameId } from '../games/types';
import type { ThemeConfig, ThemeId } from '../themes/types';
import { BigButton } from '../ui/BigButton';
import { LevelNode } from '../ui/LevelNode';
import { ParentGear } from '../ui/ParentGear';
import { startMascotIdle } from '../core/MascotMotion';
import type { LevelNodeState } from '../core/DifficultyEngine';

export interface MapSceneData {
  themeId?: ThemeId;
  gameId?: GameId;
  /** 刚刚第一次过的关；有值时播放过关动画。 */
  clearedLevel?: number;
  /** 这次过关解锁了下一关。 */
  unlockedNext?: boolean;
}

/** 每个玩法的做题场景。 */
const GAME_SCENES: Partial<Record<GameId, string>> = {
  arith: SCENE_KEYS.ARITH,
  compare: SCENE_KEYS.COMPARE,
  sequence: SCENE_KEYS.SEQUENCE,
};
const GAME_TITLES: Record<GameId, string> = { arith: '加减法', compare: '比一比', sequence: '数字接龙' };

/** 关卡点位置（1920×1080）：小路从左下弯到右上。 */
const NODE_POSITIONS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 360, y: 900 },
  { x: 620, y: 740 },
  { x: 900, y: 860 },
  { x: 1150, y: 680 },
  { x: 1400, y: 820 },
  { x: 1580, y: 590 },
  { x: 1730, y: 380 },
];
/** 主角站在当前关的右下方。 */
const MASCOT_OFFSET = { x: 108, y: 48 };
const MASCOT_SIZE = 130;

/** §3.1 闯关地图：一个主题 × 一个玩法一张地图，关卡按顺序解锁。 */
export class MapScene extends Phaser.Scene {
  public nodes: LevelNode[] = [];
  public homeButton?: BigButton;
  /** §7 v2.6：地图右下角也放家长齿轮，发现关卡太简单时不用退回首页 */
  public parentGear?: ParentGear;
  public mascot?: Phaser.GameObjects.Image;
  /** 过关 / 解锁动画：idle = 本次没有动画。 */
  public animState: 'idle' | 'running' | 'done' = 'idle';
  /** 最近一次点到的关卡号和结果（测试用）。 */
  public lastTap?: { level: number; result: 'enter' | 'locked' | 'soon' };

  private theme!: ThemeConfig;
  private gameId: GameId = 'arith';
  private animals: Phaser.GameObjects.Image[] = [];
  private positions: ReadonlyArray<{ x: number; y: number }> = NODE_POSITIONS;
  private pulseRing?: Phaser.GameObjects.Graphics;

  constructor() {
    super(SCENE_KEYS.MAP);
  }

  get nodeStates(): LevelNodeState[] {
    return this.nodes.map((n) => n.nodeState);
  }

  create(data?: MapSceneData): void {
    this.nodes = [];
    this.animals = [];
    this.pulseRing = undefined;
    this.animState = 'idle';
    this.lastTap = undefined;

    const { width, height } = this.scale;
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    const store = this.game.registry.get(REGISTRY_KEYS.PROGRESS) as ProgressStore;
    const difficulty = this.game.registry.get(REGISTRY_KEYS.DIFFICULTY) as DifficultyEngine;
    this.theme = (data?.themeId && themes.getTheme(data.themeId)) || themes.getDefaultTheme();
    this.gameId = data?.gameId ?? 'arith';

    const audio = AudioManager.get(this);
    audio.stopVoice();
    if (store.getSettings().bgm) {
      audio.startMenuBgm(this, MUSIC_CONFIG.menuBgmKey);
    }

    // §5.2：maxLevels 调高后，已过了原来最高关的孩子进入地图时自动解锁新的一关
    const autoUnlocked = !data?.clearedLevel && difficulty.syncUnlock(this.gameId);

    const total = Math.min(difficulty.getTotalLevels(this.gameId), NODE_POSITIONS.length);
    const maxLevel = difficulty.getMaxLevel(this.gameId);
    const level = difficulty.getLevel(this.gameId);
    const cleared = difficulty.getCleared(this.gameId);

    // 有动画时先画动画开始前的样子
    const clearedLevel = data?.clearedLevel;
    const unlocking = autoUnlocked || (!!clearedLevel && !!data?.unlockedNext);
    const preLevel = unlocking ? level - 1 : level;
    const stateBefore = (n: number): LevelNodeState => {
      if (clearedLevel === n) return n === preLevel ? 'current' : 'unlocked';
      if (unlocking && n === level) return 'locked';
      return levelNodeState(n, level, cleared, maxLevel);
    };

    this.add.image(width / 2, height / 2, `${this.theme.id}-bg`).setDisplaySize(width, height).setDepth(-30);
    // 关卡少于 7 个时从 7 个位置里均匀挑，小路照样铺满整张地图
    const positions = Array.from({ length: total }, (_, i) =>
      NODE_POSITIONS[total === 1 ? 0 : Math.round((i * (NODE_POSITIONS.length - 1)) / (total - 1))],
    );
    this.positions = positions;
    this.drawPath(positions);
    if (this.theme.map?.decor === 'zoo') this.drawZooDecor();

    this.homeButton = this.createHomeButton();
    this.parentGear = new ParentGear(this, {
      x: width - 110,
      y: height - 100,
      returnTo: SCENE_KEYS.MAP,
      returnData: { themeId: this.theme.id, gameId: this.gameId },
    });
    this.renderHeader(width / 2, 108);

    positions.forEach((p, i) => {
      const n = i + 1;
      const item = this.theme.items[i % this.theme.items.length];
      const state = stateBefore(n);
      const animal = this.add.image(p.x, p.y - 140, `${this.theme.id}-item-${item.id}`).setDisplaySize(104, 104);
      animal.setAlpha(state === 'locked' || state === 'soon' ? 0.5 : 1);
      this.animals.push(animal);
      const node = new LevelNode(this, p.x, p.y, {
        level: n,
        state,
        canInteract: () => this.animState !== 'running',
        onTap: (nd) => this.handleTap(nd),
      });
      this.nodes.push(node);
    });

    const mascotAt = positions[Math.min(preLevel, total) - 1];
    this.mascot = this.add
      .image(mascotAt.x + MASCOT_OFFSET.x, mascotAt.y + MASCOT_OFFSET.y, `${this.theme.id}-mascot-idle`)
      .setDisplaySize(MASCOT_SIZE, MASCOT_SIZE)
      .setDepth(5);
    startMascotIdle(this, this.theme, this.mascot);
    this.refreshPulse();

    if (clearedLevel) {
      const nextSoon = !unlocking && clearedLevel === maxLevel && clearedLevel < total;
      this.playAnimation(clearedLevel, unlocking ? level : undefined, nextSoon);
    } else if (autoUnlocked) {
      this.playAnimation(undefined, level, false);
    }
  }

  private handleTap(node: LevelNode): void {
    const audio = AudioManager.get(this);
    if (node.isPlayable()) {
      this.lastTap = { level: node.level, result: 'enter' };
      const target = GAME_SCENES[this.gameId];
      if (target && this.scene.manager.keys[target]) {
        audio.stopVoice();
        this.scene.start(target, { themeId: this.theme.id, level: node.level, announceLevel: true });
      }
      return;
    }
    const soon = node.nodeState === 'soon';
    this.lastTap = { level: node.level, result: soon ? 'soon' : 'locked' };
    node.shakeLock();
    audio.playVoice(soon ? 'map.soon' : 'map.locked');
  }

  /**
   * §3.1 过关 / 解锁动画（总长 ≤ 3 秒）。只用位移、缩放、淡出，不闪亮度。
   * clearedLevel：变绿打对号的关；unlockLevel：掉锁、变成当前关的关（主角跳过去）。
   */
  private playAnimation(clearedLevel: number | undefined, unlockLevel: number | undefined, nextSoon: boolean): void {
    const audio = AudioManager.get(this);
    this.animState = 'running';
    audio.setHoverBlocked(true);

    let voiceDone = false;
    let animDone = false;
    const finish = () => {
      if (!voiceDone || !animDone || !this.scene.isActive()) return;
      this.animState = 'done';
      audio.setHoverBlocked(false);
    };
    const voiceKey = unlockLevel ? 'map.unlock' : nextSoon ? 'map.allclear' : undefined;
    if (voiceKey) {
      playVoiceWithFallback(this, audio, voiceKey, () => {
        voiceDone = true;
        finish();
      });
    } else {
      voiceDone = true;
    }

    let t = 0;
    if (clearedLevel) {
      const node = this.nodes[clearedLevel - 1];
      this.tweens.add({ targets: node, scale: 1.2, duration: 150, yoyo: true, ease: 'Sine.easeOut' });
      this.time.delayedCall(150, () => {
        node.setNodeState('cleared');
        if (node.badge) {
          node.badge.setScale(0);
          this.tweens.add({ targets: node.badge, scale: 1, duration: 250, ease: 'Back.easeOut' });
        }
        this.refreshPulse();
      });
      t = 500;
    }

    if (unlockLevel) {
      const node = this.nodes[unlockLevel - 1];
      const target = this.positions[unlockLevel - 1];
      this.time.delayedCall(t, () => node.shakeLock(2));
      this.time.delayedCall(t + 400, () => {
        if (node.badge) {
          this.tweens.add({ targets: node.badge, y: node.badge.y + 60, alpha: 0, duration: 350, ease: 'Quad.easeIn' });
        }
      });
      this.time.delayedCall(t + 750, () => {
        node.setNodeState('current').setScale(0.8);
        this.tweens.add({ targets: node, scale: 1, duration: 250, ease: 'Back.easeOut' });
        this.tweens.add({ targets: this.animals[unlockLevel - 1], alpha: 1, duration: 250 });
        this.refreshPulse();
        if (this.mascot) {
          this.tweens.add({ targets: this.mascot, x: target.x + MASCOT_OFFSET.x, duration: 600, ease: 'Sine.easeInOut' });
          this.tweens.add({
            targets: this.mascot,
            y: target.y + MASCOT_OFFSET.y - 90,
            duration: 300,
            ease: 'Quad.easeOut',
            onComplete: () => {
              this.tweens.add({ targets: this.mascot, y: target.y + MASCOT_OFFSET.y, duration: 300, ease: 'Quad.easeIn' });
            },
          });
        }
      });
      t += 750 + 600;
    }

    this.time.delayedCall(t + 50, () => {
      animDone = true;
      finish();
    });
  }

  /** 当前关外圈慢慢放大缩小（每 1.2 秒一次，只缩放，不闪亮度）。 */
  private refreshPulse(): void {
    this.pulseRing?.destroy();
    this.pulseRing = undefined;
    const current = this.nodes.find((n) => n.nodeState === 'current');
    if (!current) return;
    const ring = this.add.graphics().setPosition(current.x, current.y).setDepth(-5);
    ring.lineStyle(10, 0xffd54f, 1);
    ring.strokeCircle(0, 0, 90);
    this.tweens.add({ targets: ring, scale: 1.12, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.pulseRing = ring;
  }

  private drawPath(positions: ReadonlyArray<{ x: number; y: number }>): void {
    const points = [new Phaser.Math.Vector2(40, 1010), ...positions.map((p) => new Phaser.Math.Vector2(p.x, p.y))];
    const last = positions[positions.length - 1];
    points.push(new Phaser.Math.Vector2(last.x + 120, last.y - 160));
    const spline = new Phaser.Curves.Spline(points);
    const samples = spline.getPoints(360);
    const g = this.add.graphics().setDepth(-20);
    g.fillStyle(0xd6b37a, 1);
    for (const p of samples) g.fillCircle(p.x, p.y, 46);
    g.fillStyle(0xf5e3b8, 1);
    for (const p of samples) g.fillCircle(p.x, p.y, 38);
  }

  /** 动物园装饰：入口拱门、栅栏、树（全部代码绘制）。 */
  private drawZooDecor(): void {
    const g = this.add.graphics().setDepth(-10);
    // 栅栏
    const fence = (x0: number, x1: number, y: number) => {
      g.fillStyle(0xffffff, 0.95);
      g.fillRect(x0, y - 22, x1 - x0, 9);
      g.fillRect(x0, y + 4, x1 - x0, 9);
      for (let x = x0 + 6; x <= x1 - 12; x += 30) {
        g.fillRoundedRect(x, y - 48, 14, 72, 6);
      }
    };
    fence(160, 470, 560);
    fence(760, 1040, 520);
    fence(1250, 1480, 470);
    // 树
    const tree = (x: number, y: number, s: number) => {
      g.fillStyle(0x8d6e63, 1);
      g.fillRoundedRect(x - 12 * s, y, 24 * s, 70 * s, 8);
      g.fillStyle(0x43a047, 1);
      g.fillCircle(x, y - 10 * s, 52 * s);
      g.fillCircle(x - 40 * s, y + 14 * s, 38 * s);
      g.fillCircle(x + 40 * s, y + 14 * s, 38 * s);
    };
    tree(1000, 330, 1);
    tree(400, 380, 0.9);
    tree(1820, 760, 1);
    tree(780, 640, 0.7);
    // 入口拱门
    g.fillStyle(0xe76f51, 1);
    g.fillRoundedRect(60, 800, 34, 220, 10);
    g.fillRoundedRect(232, 800, 34, 220, 10);
    g.fillStyle(0xf4a261, 1);
    g.fillRoundedRect(36, 748, 254, 78, 26);
    g.lineStyle(6, 0xffffff, 1);
    g.strokeRoundedRect(36, 748, 254, 78, 26);
    const title = this.theme.map?.title ?? `${this.theme.name}乐园`;
    this.add
      .text(163, 787, title, { fontFamily: FONT_UI, fontSize: '40px', fontStyle: 'bold', color: '#ffffff' })
      .setOrigin(0.5)
      .setDepth(-10);
  }

  private createHomeButton(): BigButton {
    const btn = new BigButton(this, {
      x: 125,
      y: 108,
      width: 150,
      height: 150,
      radius: 40,
      fillColor: 0xffffff,
      shadowColor: 0xcbd5e1,
      borderColor: 0x38bdf8,
      borderWidth: 6,
      onClick: () => this.scene.start(SCENE_KEYS.THEME_SELECT),
    });
    const house = this.add.graphics();
    house.fillStyle(0xff7043, 1);
    house.fillTriangle(0, -44, -44, -4, 44, -4);
    house.fillStyle(0xffe082, 1);
    house.fillRoundedRect(-30, -6, 60, 46, 8);
    house.fillStyle(0x8d6e63, 1);
    house.fillRoundedRect(-12, 12, 24, 28, 6);
    btn.add(house);
    btn.setDepth(30);
    return btn;
  }

  private renderHeader(cx: number, cy: number): void {
    const primary = Phaser.Display.Color.HexStringToColor(this.theme.palette.primary).color;
    const pill = this.add.graphics();
    pill.fillStyle(0xffffff, 0.94);
    pill.fillRoundedRect(cx - 260, cy - 50, 520, 100, 50);
    pill.lineStyle(5, primary, 1);
    pill.strokeRoundedRect(cx - 260, cy - 50, 520, 100, 50);
    const title = this.theme.map?.title ?? `${this.theme.name}乐园`;
    this.add
      .text(cx, cy, `${title} · ${GAME_TITLES[this.gameId]}`, {
        fontFamily: FONT_UI,
        fontSize: '46px',
        fontStyle: 'bold',
        color: '#1e3a5f',
      })
      .setOrigin(0.5);
  }
}
