import Phaser from 'phaser';
import { REGISTRY_KEYS, SCENE_KEYS } from '../config';
import { DifficultyEngine } from '../core/DifficultyEngine';
import { ProgressStore } from '../core/ProgressStore';
import { PlayTimer } from '../core/PlayTimer';
import { ThemeRegistry } from '../core/ThemeRegistry';

/** 启动引导场景：加载数字字体、初始化存储与主题注册表。 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  async create(): Promise<void> {
    const store = new ProgressStore();
    const difficulty = new DifficultyEngine(store);
    const themes = new ThemeRegistry();

    this.game.registry.set(REGISTRY_KEYS.PROGRESS, store);
    this.game.registry.set(REGISTRY_KEYS.DIFFICULTY, difficulty);
    this.game.registry.set(REGISTRY_KEYS.THEMES, themes);
    this.game.registry.set(REGISTRY_KEYS.PLAY_TIMER, new PlayTimer(this.game, store));

    await this.loadNumberFont();
    this.scene.start(SCENE_KEYS.PRELOAD);
  }

  private async loadNumberFont(): Promise<void> {
    if (typeof FontFace === 'undefined' || typeof document === 'undefined') return;
    try {
      const face = new FontFace('NumberFont', 'url(assets/fonts/Fredoka.ttf)', {
        weight: '100 900',
        style: 'normal',
      });
      const timeout = new Promise<void>((resolve) => setTimeout(resolve, 1500));
      await Promise.race([
        face.load().then((loaded) => {
          document.fonts.add(loaded);
        }),
        timeout,
      ]);
    } catch {
      // 回退到系统圆润字体，不阻塞启动
    }
  }
}
