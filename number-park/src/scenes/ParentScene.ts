import Phaser from 'phaser';
import { DIFFICULTY_CONFIG, ENABLED_GAMES, FONT_UI, SCENE_KEYS } from '../config';
import { AudioManager } from '../core/AudioManager';
import type { ProgressStore } from '../core/ProgressStore';
import type { GameId } from '../games/types';
import { BigButton } from '../ui/BigButton';

/** 家长页每行高度与行距（M3.2 审核：行高 ≥ 170px）。行数随已上线玩法增加，面板高度跟着算。 */
const ROW_HEIGHT = 170;
const ROW_STEP = ROW_HEIGHT + 14;
const PANEL_HEADER = 170;
const PANEL_FOOTER = 170;

/** 家长页数据：从哪个场景进入，关闭时就回哪里。 */
export interface ParentSceneData {
  returnTo?: string;
  returnData?: Record<string, unknown>;
}

/** §7 家长页（目前做「解锁到第 N 关」与「背景音乐开关」；统计、重置、时长提醒、Cmd+Q 提示留到 M7）。 */
export class ParentScene extends Phaser.Scene {
  public levelRows: Partial<Record<GameId, { levelText: Phaser.GameObjects.Text; minusButton: BigButton; plusButton: BigButton }>> = {};
  public bgmToggleLabel?: Phaser.GameObjects.Text;
  public bgmToggle?: BigButton;
  public closeButton?: BigButton;

  private progress!: ProgressStore;

  constructor() {
    super(SCENE_KEYS.PARENT);
  }

  create(data?: ParentSceneData): void {
    this.levelRows = {};
    const { width, height } = this.scale;
    this.progress = this.game.registry.get('progressStore') as ProgressStore;

    // 家长页独立显示：停掉其他所有场景（含奖励页/做题页），避免遮罩下露出别的页面
    for (const other of this.scene.manager.getScenes(true)) {
      if (other !== this && other.scene.key !== SCENE_KEYS.BOOT && other.scene.key !== SCENE_KEYS.PRELOAD) {
        other.scene.stop();
      }
    }
    AudioManager.get(this).stopVoice();

    // 半透明遮罩，盖住下层菜单
    this.add.rectangle(0, 0, width, height, 0x0f172a, 0.55).setOrigin(0);

    const panelW = 1180;
    const rowCount = ENABLED_GAMES.length + 1;
    const panelH = Math.min(height - 20, PANEL_HEADER + rowCount * ROW_STEP + PANEL_FOOTER);
    const px = width / 2;
    const py = height / 2;
    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 0.98);
    panel.fillRoundedRect(px - panelW / 2, py - panelH / 2, panelW, panelH, 40);
    panel.lineStyle(6, 0x90caf9, 1);
    panel.strokeRoundedRect(px - panelW / 2, py - panelH / 2, panelW, panelH, 40);

    this.add
      .text(px, py - panelH / 2 + 70, '家长设置', {
        fontFamily: FONT_UI,
        fontSize: '52px',
        fontStyle: 'bold',
        color: '#1e3a5f',
      })
      .setOrigin(0.5);

    this.add
      .text(px, py - panelH / 2 + 128, '调高后中间的关可以直接玩；调低后更高的关重新上锁', {
        fontFamily: FONT_UI,
        fontSize: '26px',
        color: '#64748b',
      })
      .setOrigin(0.5);

    // 解锁到第 N 关：每个已上线玩法一行
    // M3.2 审核：每行高 ROW_HEIGHT（≥ 170px），140px 的按钮在行内垂直居中，行与说明文字不重叠
    const rowStartY = py - panelH / 2 + PANEL_HEADER + ROW_HEIGHT / 2;
    ENABLED_GAMES.forEach((gameId, idx) => {
      this.createLevelRow(gameId, px, rowStartY + idx * ROW_STEP);
    });

    // 背景音乐开关
    this.createBgmToggle(px, rowStartY + ENABLED_GAMES.length * ROW_STEP);

    // 关闭按钮
    this.closeButton = new BigButton(this, {
      x: px,
      y: py + panelH / 2 - 90,
      width: 320,
      height: 120,
      radius: 36,
      fillColor: 0x38bdf8,
      shadowColor: 0x0284c7,
      borderColor: 0xffffff,
      borderWidth: 5,
      label: '完成',
      fontSize: 44,
      onClick: () => this.close(data),
    });

    this.events.once('shutdown', () => {
      this.levelRows = {};
      this.bgmToggleLabel = undefined;
    });
  }

  private createLevelRow(gameId: GameId, cx: number, y: number): void {
    const game = this.progress.getGameProgress(gameId);
    const maxLevel = DIFFICULTY_CONFIG.maxLevels[gameId];
    const level = Math.min(Math.max(1, game.level), maxLevel);

    const rowBg = this.add.graphics();
    rowBg.fillStyle(0xf1f5f9, 1);
    rowBg.fillRoundedRect(cx - 520, y - ROW_HEIGHT / 2, 1040, ROW_HEIGHT, 24);

    this.add
      .text(cx - 480, y, this.getGameName(gameId), {
        fontFamily: FONT_UI,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#1e3a5f',
      })
      .setOrigin(0, 0.5);

    const levelText = this.add
      .text(cx - 280, y, `解锁到第 ${level} 关\n${this.getLevelDescription(gameId, level)}`, {
        fontFamily: FONT_UI,
        fontSize: '30px',
        color: '#0369a1',
        lineSpacing: 10,
      })
      .setOrigin(0, 0.5);
    const makeArrow = (dir: -1 | 1, x: number): BigButton => {
      const enabled = dir === -1 ? level > 1 : level < maxLevel;
      const btn = new BigButton(this, {
        x,
        y,
        width: 140,
        height: 140,
        radius: 32,
        fillColor: enabled ? 0x4ade80 : 0xe2e8f0,
        shadowColor: enabled ? 0x16a34a : 0xcbd5e1,
        borderColor: 0xffffff,
        borderWidth: 4,
        onClick: () => this.adjustLevel(gameId, dir),
      });
      const arrow = this.add.graphics();
      arrow.fillStyle(enabled ? 0xffffff : 0x94a3b8, 1);
      // dir=-1 画 ◀（减一关），dir=1 画 ▶（加一关）
      const tipX = dir * 26;
      const backX = -dir * 18;
      arrow.fillTriangle(tipX, 0, backX, -24, backX, 24);
      btn.add(arrow);
      if (!enabled) btn.setDisabled(true);
      return btn;
    };

    const minusButton = makeArrow(-1, cx + 280);
    const plusButton = makeArrow(1, cx + 440);
    this.levelRows[gameId] = { levelText, minusButton, plusButton };
  }

  private createBgmToggle(cx: number, y: number): void {
    const enabled = this.progress.getSettings().bgm;

    const rowBg = this.add.graphics();
    rowBg.fillStyle(0xf1f5f9, 1);
    rowBg.fillRoundedRect(cx - 520, y - ROW_HEIGHT / 2, 1040, ROW_HEIGHT, 24);

    this.add
      .text(cx - 480, y, '背景音乐', {
        fontFamily: FONT_UI,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#1e3a5f',
      })
      .setOrigin(0, 0.5);

    const toggle = new BigButton(this, {
      x: cx + 370,
      y,
      width: 260,
      height: 140,
      radius: 32,
      fillColor: enabled ? 0x4ade80 : 0xe2e8f0,
      shadowColor: enabled ? 0x16a34a : 0xcbd5e1,
      borderColor: 0xffffff,
      borderWidth: 4,
      onClick: () => this.toggleBgm(),
    });
    this.bgmToggleLabel = this.add
      .text(0, 0, enabled ? '开' : '关', {
        fontFamily: FONT_UI,
        fontSize: '38px',
        fontStyle: 'bold',
        color: enabled ? '#ffffff' : '#64748b',
      })
      .setOrigin(0.5);
    toggle.add(this.bgmToggleLabel);
    this.bgmToggle = toggle;
  }

  private adjustLevel(gameId: GameId, dir: -1 | 1): void {
    const maxLevel = DIFFICULTY_CONFIG.maxLevels[gameId];
    const current = Math.min(Math.max(1, this.progress.getGameProgress(gameId).level), maxLevel);
    const next = Math.min(maxLevel, Math.max(1, current + dir));
    if (next === current) return;
    this.progress.setUnlockedLevel(gameId, next);
    this.scene.restart();
  }

  private toggleBgm(): void {
    const next = !this.progress.getSettings().bgm;
    this.progress.setBgmEnabled(next);
    const audio = AudioManager.get(this);
    if (!next) {
      audio.fadeOutMenuBgm(this);
    }
    this.scene.restart();
  }

  private close(data?: ParentSceneData): void {
    const returnTo = data?.returnTo ?? SCENE_KEYS.START;
    if (this.scene.manager.keys[returnTo]) {
      this.scene.start(returnTo, data?.returnData ?? {});
    } else {
      this.scene.start(SCENE_KEYS.START);
    }
  }

  private getGameName(gameId: GameId): string {
    return gameId === 'arith' ? '加减法' : gameId === 'compare' ? '比一比' : '数字接龙';
  }

  /** 与 §4.1.1 分级表一致的“这一级练什么”。 */
  private getLevelDescription(gameId: GameId, level: number): string {
    if (gameId === 'compare') {
      return ['10 以内比大小', '20 以内比大小（有点）', '20 以内比大小', '100 以内比大小'][level - 1] ?? '';
    }
    if (gameId === 'sequence') {
      return ['1~10 填最后一个', '1~10 填中间', '1~20 接龙', '两位数不跨十', '两位数跨十', '十个十个地数'][level - 1] ?? '';
    }
    switch (level) {
      case 1:
        return '5 以内加法';
      case 2:
        return '5 以内减法';
      case 3:
        return '10 以内加减混合';
      case 4:
        return '10 加几、十几减几';
      case 5:
        return '不进位加、不退位减';
      case 6:
        return '进位加法（凑十法）';
      default:
        return '退位减法（破十法）';
    }
  }
}
