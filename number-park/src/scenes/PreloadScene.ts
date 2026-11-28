import Phaser from 'phaser';
import { FONT_UI, REGISTRY_KEYS, SCENE_KEYS } from '../config';
import { AudioManager } from '../core/AudioManager';
import type { ThemeRegistry } from '../core/ThemeRegistry';

/** 预加载场景：加载可用主题图片与通用数字/导航/音效音频，显示柔和进度条。 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.PRELOAD);
  }

  preload(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#e8f7ff');

    this.add
      .text(width / 2, height * 0.38, '数感乐园', {
        fontFamily: FONT_UI,
        fontSize: '88px',
        fontStyle: 'bold',
        color: '#1e3a5f',
      })
      .setOrigin(0.5);

    const barWidth = 760;
    const barHeight = 36;
    const barBg = this.add.graphics();
    barBg.fillStyle(0xffffff, 1);
    barBg.fillRoundedRect(width / 2 - barWidth / 2 - 6, height * 0.52 - barHeight / 2 - 6, barWidth + 12, barHeight + 12, 24);
    barBg.lineStyle(4, 0x90caf9, 1);
    barBg.strokeRoundedRect(width / 2 - barWidth / 2 - 6, height * 0.52 - barHeight / 2 - 6, barWidth + 12, barHeight + 12, 24);

    const fill = this.add.graphics();
    this.load.on('progress', (p: number) => {
      fill.clear();
      fill.fillStyle(0xff9f1c, 1);
      const w = Math.max(24, barWidth * p);
      fill.fillRoundedRect(width / 2 - barWidth / 2, height * 0.52 - barHeight / 2, w, barHeight, 18);
    });

    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    for (const theme of themes.getAvailableThemes()) {
      this.load.image(`${theme.id}-bg`, theme.background);
      this.load.image(`${theme.id}-cover`, theme.cover);
      this.load.image(`${theme.id}-mascot-idle`, theme.mascot.idle);
      this.load.image(`${theme.id}-mascot-happy`, theme.mascot.happy);
      this.load.image(`${theme.id}-mascot-think`, theme.mascot.think);
      this.load.image(`${theme.id}-path`, theme.pathTile);
      for (const item of theme.items) {
        this.load.image(`${theme.id}-item-${item.id}`, item.image);
      }
      this.load.audio(`nav.theme.${theme.id}`, `audio/common/nav.theme.${theme.id}.mp3`);
    }

    for (let i = 0; i <= 100; i++) {
      this.load.audio(`num.${i}`, `audio/common/num.${i}.mp3`);
    }

    for (const gameId of ['count', 'compare', 'sequence']) {
      this.load.audio(`nav.game.${gameId}`, `audio/common/nav.game.${gameId}.mp3`);
    }

    this.load.audio('sfx.click', 'audio/common/sfx.click.mp3');
    this.load.audio('sfx.correct', 'audio/common/sfx.correct.mp3');
    this.load.audio('sfx.star', 'audio/common/sfx.star.mp3');
  }

  create(): void {
    AudioManager.get(this);
    this.scene.start(SCENE_KEYS.START);
  }
}
