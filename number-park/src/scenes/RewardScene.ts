import Phaser from 'phaser';
import { FONT_UI, MUSIC_CONFIG, QUESTIONS_PER_ROUND, REGISTRY_KEYS, REWARD_BUTTON_DELAY_MS, SCENE_KEYS } from '../config';
import { AudioManager } from '../core/AudioManager';
import type { ProgressStore } from '../core/ProgressStore';
import type { ThemeRegistry } from '../core/ThemeRegistry';
import { createThemeEffects } from '../effects';
import type { GameId } from '../games/types';
import type { ThemeId } from '../themes/types';
import { BigButton } from '../ui/BigButton';

export interface RewardSceneData {
  themeId?: ThemeId;
  gameId?: GameId;
  /** 每题是否一次答对（true = 金星，false = 灰星）。 */
  results?: boolean[];
  /** 本关级别。 */
  level?: number;
  /** 下一关级别（DifficultyEngine 已写入进度）。 */
  nextLevel?: number;
  /** 本关已经是最高关。 */
  atMaxLevel?: boolean;
}

export type RewardAction = '下一关' | '再来一关' | '再来一次';

/**
 * §3（v2.2）奖励页：5 个星位按本关结果依次亮起（金星“叮”一声，灰星静默）。
 * - 5 颗金星：全对特效 + 庆祝小曲 + “全部答对，你真棒！”，3 秒后出现“下一关”（最高关时“再来一关”）；
 * - 有灰星：完成特效 + “完成啦！再来一次就能拿到全部金星！”，3 秒后出现“再来一次”。
 * 累计星星只加金星。
 */
export class RewardScene extends Phaser.Scene {
  public perfect = false;
  public actionLabel?: RewardAction;
  public actionButton?: BigButton;
  public starSlots: Phaser.GameObjects.Star[] = [];

  constructor() {
    super(SCENE_KEYS.REWARD);
  }

  create(data?: RewardSceneData): void {
    const { width, height } = this.scale;
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    const store = this.game.registry.get(REGISTRY_KEYS.PROGRESS) as ProgressStore;
    const theme = (data?.themeId && themes.getTheme(data.themeId)) || themes.getDefaultTheme();

    const results = Array.from({ length: QUESTIONS_PER_ROUND }, (_, i) => data?.results?.[i] === true);
    const goldCount = results.filter(Boolean).length;
    this.perfect = goldCount === QUESTIONS_PER_ROUND;
    this.actionLabel = undefined;
    this.actionButton = undefined;
    this.starSlots = [];
    store.addStars(goldCount);

    this.add.image(width / 2, height / 2, `${theme.id}-bg`).setDisplaySize(width, height).setDepth(-10);

    // 左上角返回首页按钮
    const homeBtn = new BigButton(this, {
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
    homeBtn.add(house);

    this.add
      .text(width / 2, 145, this.perfect ? '全部答对！' : '完成啦！', {
        fontFamily: FONT_UI,
        fontSize: '96px',
        fontStyle: 'bold',
        color: '#ff6f00',
        stroke: '#ffffff',
        strokeThickness: 14,
      })
      .setOrigin(0.5);

    // 5 个星位依次亮起：金星“叮”，灰星静默、不闪
    const starSpacing = 150;
    const starStartX = width / 2 - ((QUESTIONS_PER_ROUND - 1) * starSpacing) / 2;
    results.forEach((gold, i) => {
      const sx = starStartX + i * starSpacing;
      const star = this.add.star(sx, 310, 5, 24, 54, 0xf1f5f9).setStrokeStyle(5, 0xffffff);
      this.starSlots.push(star);
      this.time.delayedCall(260 * (i + 1), () => {
        if (!this.scene.isActive()) return;
        if (gold) {
          star.setFillStyle(0xffca28).setScale(0.3);
          this.tweens.add({
            targets: star,
            scale: 1.12,
            duration: 240,
            ease: 'Back.easeOut',
            onComplete: () => star.setScale(1),
          });
          AudioManager.get(this).playSfx('sfx.star');
        } else {
          star.setFillStyle(0x9ca3af);
        }
      });
    });

    const mascot = this.add.image(width / 2, 560, `${theme.id}-mascot-happy`).setDisplaySize(270, 270);
    this.tweens.add({
      targets: mascot,
      y: 520,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    const audio = AudioManager.get(this);
    audio.fadeOutMenuBgm(this);
    const effects = createThemeEffects({ theme, mascot });
    if (this.perfect) {
      audio.playMusic(MUSIC_CONFIG.celebrateKey);
      audio.playVoice('reward.perfect');
      void effects.perfect(this);
    } else {
      audio.playVoice('reward.finished');
      void effects.finished(this);
    }

    this.time.delayedCall(REWARD_BUTTON_DELAY_MS, () => {
      if (!this.scene.isActive()) return;
      const label: RewardAction = this.perfect ? (data?.atMaxLevel ? '再来一关' : '下一关') : '再来一次';
      this.showActionButton(width / 2, 845, label, theme.id, data?.gameId, label === '下一关');
    });
  }

  private showActionButton(
    cx: number,
    cy: number,
    label: RewardAction,
    themeId: ThemeId,
    gameId: GameId | undefined,
    announceLevel: boolean,
  ): void {
    const btn = new BigButton(this, {
      x: cx,
      y: cy,
      width: 380,
      height: 160,
      radius: 44,
      fillColor: label === '再来一次' ? 0x38bdf8 : 0x4ade80,
      shadowColor: label === '再来一次' ? 0x0284c7 : 0x16a34a,
      borderColor: 0xffffff,
      borderWidth: 6,
      label,
      fontSize: 56,
      onClick: () => {
        // 下一关的级别已在一关结束时写入进度；这里只决定是否播“第 N 关，开始！”
        const target = gameId === 'arith' ? SCENE_KEYS.ARITH : SCENE_KEYS.GAME_SELECT;
        if (this.scene.manager.keys[target]) {
          this.scene.start(target, { themeId, announceLevel });
        } else {
          this.scene.start(SCENE_KEYS.GAME_SELECT, { themeId });
        }
      },
    });
    btn.setScale(0.2);
    this.tweens.add({ targets: btn, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.actionButton = btn;
    this.actionLabel = label;
  }
}
