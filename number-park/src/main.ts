import Phaser from 'phaser';
import './style.css';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { StartScene } from './scenes/StartScene';
import { ThemeSelectScene } from './scenes/ThemeSelectScene';
import { GameSelectScene } from './scenes/GameSelectScene';
import { MapScene } from './scenes/MapScene';
import { RewardScene } from './scenes/RewardScene';
import { ParentScene } from './scenes/ParentScene';
import { ArithScene } from './games/arith/ArithScene';
import { CompareScene } from './games/compare/CompareScene';
import { SequenceScene } from './games/sequence/SequenceScene';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#e8f7ff',
  pixelArt: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    BootScene,
    PreloadScene,
    StartScene,
    ThemeSelectScene,
    GameSelectScene,
    MapScene,
    ArithScene,
    CompareScene,
    SequenceScene,
    RewardScene,
    ParentScene,
  ],
};

const game = new Phaser.Game(config);

if (import.meta.env.DEV || import.meta.env.VITE_PLAYTEST === 'true') {
  (window as unknown as { __PHASER_GAME__: Phaser.Game }).__PHASER_GAME__ = game;
}
