import Phaser from 'phaser';
import { FONT_UI, MUSIC_CONFIG, REGISTRY_KEYS, SCENE_KEYS } from '../config';
import { AudioManager } from '../core/AudioManager';
import type { ThemeRegistry } from '../core/ThemeRegistry';
import { compareVoiceKeys } from '../games/compare/generator';

const COMPARE_VOICE_KEYS = compareVoiceKeys();

/** 预加载场景：加载可用主题图片与通用数字/导航/符号/动作/音效音频，显示柔和进度条。 */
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
    barBg.fillRoundedRect(
      width / 2 - barWidth / 2 - 6,
      height * 0.52 - barHeight / 2 - 6,
      barWidth + 12,
      barHeight + 12,
      24,
    );
    barBg.lineStyle(4, 0x90caf9, 1);
    barBg.strokeRoundedRect(
      width / 2 - barWidth / 2 - 6,
      height * 0.52 - barHeight / 2 - 6,
      barWidth + 12,
      barHeight + 12,
      24,
    );

    const fill = this.add.graphics();
    this.load.on('progress', (p: number) => {
      fill.clear();
      fill.fillStyle(0xff9f1c, 1);
      const w = Math.max(24, barWidth * p);
      fill.fillRoundedRect(
        width / 2 - barWidth / 2,
        height * 0.52 - barHeight / 2,
        w,
        barHeight,
        18,
      );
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

      if (theme.id === 'animals') {
        for (const item of theme.items) {
          this.load.audio(item.nameAudio, `audio/themes/${theme.id}/${item.nameAudio}.mp3`);
          this.load.audio(`act.add.${item.id}`, `audio/common/act.add.${item.id}.mp3`);
          this.load.audio(`act.sub.${item.id}`, `audio/common/act.sub.${item.id}.mp3`);
        }
        for (const praiseKey of theme.voice.praise) {
          this.load.audio(praiseKey, `audio/common/${praiseKey}.mp3`);
        }
      }
    }

    for (let i = 0; i <= 100; i++) {
      this.load.audio(`num.${i}`, `audio/common/num.${i}.mp3`);
    }

    for (let n = 11; n <= 20; n++) {
      this.load.audio(`count.tenframe.${n}`, `audio/common/count.tenframe.${n}.mp3`);
    }
    // M5：比一比答对语音（只加载会出现的组合）
    for (const key of COMPARE_VOICE_KEYS) {
      this.load.audio(key, `audio/common/${key}.mp3`);
    }
    // M4：凑十法、破十法讲解
    for (let n = 1; n <= 9; n++) {
      this.load.audio(`hint.maketen.${n}`, `audio/common/hint.maketen.${n}.mp3`);
    }
    for (let n = 11; n <= 19; n++) {
      this.load.audio(`hint.split.${n}`, `audio/common/hint.split.${n}.mp3`);
    }

    for (const key of [
      'sym.plus',
      'sym.minus',
      'sym.equal',
      'fb.retry',
      'fb.demo',
      'fb.levelup',
      'fb.look',
      'fb.lookglow',
      'fb.ok',
      'fb.wrong.1',
      'fb.wrong.2',
      'fb.wrong.3',
      'q.compare.bigger',
      'q.compare.smaller',
      'q.compare.tens',
      'q.compare.ones',
      'q.sequence.animals',
      'q.sequence.tens.animals',
      'map.locked',
      'map.soon',
      'map.unlock',
      'map.allclear',
      'map.level.1',
      'map.level.2',
      'map.level.3',
      'map.level.4',
      'map.level.5',
      'map.level.6',
      'map.level.7',
      'fx.combo',
      'reward.perfect',
      'reward.finished',
      'level.start.1',
      'level.start.2',
      'level.start.3',
      'level.start.4',
      'level.start.5',
      'level.start.6',
      'level.start.7',
      'praise.common.1',
      'praise.common.2',
      'praise.common.3',
      'praise.common.4',
      'praise.common.5',
      'praise.common.6',
    ]) {
      this.load.audio(key, `audio/common/${key}.mp3`);
    }

    // §M3.1：一次性预加载全部算式与答案语音（eq.* / ans.*，共 760 个小文件），
    // 避免每题临时加载在场景重启时回调丢失导致流程卡住。
    for (let a = 1; a <= 19; a++) {
      for (let b = 1; a + b <= 20; b++) {
        this.load.audio(`eq.add.${a}.${b}`, `audio/common/eq.add.${a}.${b}.mp3`);
        this.load.audio(`ans.add.${a}.${b}`, `audio/common/ans.add.${a}.${b}.mp3`);
      }
    }
    for (let a = 2; a <= 20; a++) {
      for (let b = 1; b < a; b++) {
        this.load.audio(`eq.sub.${a}.${b}`, `audio/common/eq.sub.${a}.${b}.mp3`);
        this.load.audio(`ans.sub.${a}.${b}`, `audio/common/ans.sub.${a}.${b}.mp3`);
      }
    }

    for (const gameId of ['arith', 'compare', 'sequence']) {
      this.load.audio(`nav.game.${gameId}`, `audio/common/nav.game.${gameId}.mp3`);
    }

    this.load.audio('sfx.click', 'audio/common/sfx.click.mp3');
    this.load.audio('sfx.correct', 'audio/common/sfx.correct.mp3');
    this.load.audio('sfx.star', 'audio/common/sfx.star.mp3');

    // §6.4：背景音乐（菜单循环）与庆祝小曲（奖励页一次性）
    this.load.audio(MUSIC_CONFIG.menuBgmKey, MUSIC_CONFIG.menuBgmFile);
    this.load.audio(MUSIC_CONFIG.celebrateKey, MUSIC_CONFIG.celebrateFile);
  }

  create(): void {
    AudioManager.get(this);
    this.scene.start(SCENE_KEYS.START);
  }
}
