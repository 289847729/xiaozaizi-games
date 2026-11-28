import Phaser from 'phaser';
import { FONT_UI, MUSIC_CONFIG, QUESTIONS_PER_ROUND, REGISTRY_KEYS, REWARD_BUTTON_DELAY_MS, SCENE_KEYS } from '../config';
import { AudioManager } from '../core/AudioManager';
import { Feedback } from '../core/Feedback';
import type { ProgressStore } from '../core/ProgressStore';
import type { ThemeRegistry } from '../core/ThemeRegistry';
import type { GameId } from '../games/types';
import type { ThemeId } from '../themes/types';
import { BigButton } from '../ui/BigButton';

export interface RewardSceneData {
  themeId?: ThemeId;
  gameId?: GameId;
  starsEarned?: number;
  leveledUp?: boolean;
}

/** 局末奖励页：主角欢呼、5 颗星依次亮起，3 秒后出现“再玩一次”和“换个游戏”。 */
export class RewardScene extends Phaser.Scene {
  public replayButton?: BigButton;
  public switchButton?: BigButton;

  constructor() {
    super(SCENE_KEYS.REWARD);
  }

  create(data?: RewardSceneData): void {
    const { width, height } = this.scale;
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    const store = this.game.registry.get(REGISTRY_KEYS.PROGRESS) as ProgressStore;
    const theme = (data?.themeId && themes.getTheme(data.themeId)) || themes.getDefaultTheme();
    const starsEarned = Math.min(QUESTIONS_PER_ROUND, Math.max(1, data?.starsEarned ?? QUESTIONS_PER_ROUND));

    store.addStars(starsEarned);

    // §6.4：奖励页不放循环音乐，播放一段 3~5 秒庆祝小曲；语音表扬照常
    const audio = AudioManager.get(this);
    audio.fadeOutMenuBgm(this);
    audio.playMusic(MUSIC_CONFIG.celebrateKey);
    audio.playVoice('praise.common.1');

    this.add.image(width / 2, height / 2, `${theme.id}-bg`).setDisplaySize(width, height);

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

    // 表扬标题
    this.add
      .text(width / 2, 145, '你真棒！', {
        fontFamily: FONT_UI,
        fontSize: '96px',
        fontStyle: 'bold',
        color: '#ff6f00',
        stroke: '#ffffff',
        strokeThickness: 14,
      })
      .setOrigin(0.5);

    // 5 颗星依次亮起
    const starSpacing = 150;
    const starStartX = width / 2 - ((QUESTIONS_PER_ROUND - 1) * starSpacing) / 2;
    for (let i = 0; i < QUESTIONS_PER_ROUND; i++) {
      const sx = starStartX + i * starSpacing;
      const sy = 310;
      const star = this.add.star(sx, sy, 5, 24, 54, 0xd1d5db).setStrokeStyle(5, 0xffffff);
      if (i < starsEarned) {
        this.time.delayedCall(260 * (i + 1), () => {
          if (!this.scene.isActive()) return;
          star.setFillStyle(0xffca28).setScale(0.3);
          this.tweens.add({
            targets: star,
            scale: 1.12,
            duration: 240,
            ease: 'Back.easeOut',
            onComplete: () => star.setScale(1),
          });
          AudioManager.get(this).playSfx('sfx.star');
          Feedback.spawnCelebrationStars(this, sx, sy);
        });
      }
    }

    // 主角欢呼动画
    const mascot = this.add.image(width / 2, 560, `${theme.id}-mascot-happy`).setDisplaySize(270, 270);
    this.tweens.add({
      targets: mascot,
      y: 520,
      duration: 420,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 3 秒后出现“再玩一次”和“换个游戏”
    this.time.delayedCall(REWARD_BUTTON_DELAY_MS, () => {
      if (!this.scene.isActive()) return;
      this.showActionButtons(width / 2, 845, theme.id, data?.gameId);
    });
  }

  private showActionButtons(cx: number, cy: number, themeId: ThemeId, gameId?: GameId): void {
    const replay = new BigButton(this, {
      x: cx - 210,
      y: cy,
      width: 320,
      height: 150,
      radius: 40,
      fillColor: 0x4ade80,
      shadowColor: 0x16a34a,
      borderColor: 0xffffff,
      borderWidth: 6,
      label: '再玩一次',
      fontSize: 48,
      onClick: () => {
        const target =
          gameId === 'arith'
            ? SCENE_KEYS.ARITH
            : gameId === 'compare'
              ? SCENE_KEYS.COMPARE
              : gameId === 'sequence'
                ? SCENE_KEYS.SEQUENCE
                : SCENE_KEYS.GAME_SELECT;
        if (this.scene.manager.keys[target]) {
          this.scene.start(target, { themeId });
        } else {
          this.scene.start(SCENE_KEYS.GAME_SELECT, { themeId });
        }
      },
    });
    replay.setScale(0.2);
    this.tweens.add({ targets: replay, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.replayButton = replay;

    const switchBtn = new BigButton(this, {
      x: cx + 210,
      y: cy,
      width: 320,
      height: 150,
      radius: 40,
      fillColor: 0x38bdf8,
      shadowColor: 0x0284c7,
      borderColor: 0xffffff,
      borderWidth: 6,
      label: '换个游戏',
      fontSize: 48,
      onClick: () => this.scene.start(SCENE_KEYS.GAME_SELECT, { themeId }),
    });
    switchBtn.setScale(0.2);
    this.tweens.add({ targets: switchBtn, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.switchButton = switchBtn;
  }
}
