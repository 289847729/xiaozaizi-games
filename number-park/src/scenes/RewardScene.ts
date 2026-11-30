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
  /** 本关关卡号。 */
  level?: number;
  /** 第一次过这一关（回地图时播过关动画）。 */
  newlyCleared?: boolean;
  /** 这次过关解锁了下一关。 */
  unlockedNext?: boolean;
}

export type RewardAction = '继续' | '再来一次';

/**
 * §3（v2.4）奖励页：5 个星位按本关结果依次亮起（金星“叮”一声，灰星静默）。
 * - 5 颗金星（过关）：全对特效 + 庆祝小曲 + “全部答对，你真棒！”，3 秒后出现“继续”，点了回地图；
 * - 有灰星：完成特效 + “完成啦！再来一次就能拿到全部金星！”，3 秒后出现“再来一次”和小一点的“地图”。
 * 左上角小房子回地图。累计星星只加金星。
 */
export class RewardScene extends Phaser.Scene {
  public perfect = false;
  public actionLabel?: RewardAction;
  public actionButton?: BigButton;
  /** 有灰星时“再来一次”旁边的“地图”按钮。 */
  public mapButton?: BigButton;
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
    this.mapButton = undefined;
    const gameId: GameId = data?.gameId ?? 'arith';
    const goMap = (withAnimation: boolean) =>
      this.scene.start(SCENE_KEYS.MAP, {
        themeId: theme.id,
        gameId,
        ...(withAnimation && data?.newlyCleared ? { clearedLevel: data.level, unlockedNext: data.unlockedNext } : {}),
      });
    this.starSlots = [];
    store.addStars(goldCount);

    this.add.image(width / 2, height / 2, `${theme.id}-bg`).setDisplaySize(width, height).setDepth(-10);

    // 左上角小房子回地图（过关时同样播放过关动画）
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
      onClick: () => goMap(true),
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
      if (this.perfect) {
        this.showActionButton(width / 2, 845, '继续', () => goMap(true));
      } else {
        this.showActionButton(width / 2 - 120, 845, '再来一次', () => this.replay(theme.id, gameId, data?.level));
        this.mapButton = this.createMapButton(width / 2 + 220, 845, () => goMap(false));
      }
    });
  }

  private replay(themeId: ThemeId, gameId: GameId, level: number | undefined): void {
    const target = { arith: SCENE_KEYS.ARITH, compare: SCENE_KEYS.COMPARE, sequence: SCENE_KEYS.SEQUENCE }[gameId];
    if (target && this.scene.manager.keys[target]) {
      this.scene.start(target, { themeId, level });
    } else {
      this.scene.start(SCENE_KEYS.MAP, { themeId, gameId });
    }
  }

  private createMapButton(cx: number, cy: number, onClick: () => void): BigButton {
    const btn = new BigButton(this, {
      x: cx,
      y: cy,
      width: 200,
      height: 140,
      radius: 40,
      fillColor: 0xffffff,
      shadowColor: 0xcbd5e1,
      borderColor: 0x4ade80,
      borderWidth: 6,
      label: '地图',
      labelColor: '#16a34a',
      fontSize: 44,
      onClick,
    });
    btn.setScale(0.2);
    this.tweens.add({ targets: btn, scale: 1, duration: 260, ease: 'Back.easeOut' });
    return btn;
  }

  private showActionButton(cx: number, cy: number, label: RewardAction, onClick: () => void): void {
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
      onClick,
    });
    btn.setScale(0.2);
    this.tweens.add({ targets: btn, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.actionButton = btn;
    this.actionLabel = label;
  }
}
