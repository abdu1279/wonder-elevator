import './style.css';
import Phaser from 'phaser';
import { LAYOUT, PALETTE } from './config/gameConfig';
import { saveManager } from './state/saveManager';
import { BootScene } from './scenes/BootScene';
import { SplashScene } from './scenes/SplashScene';
import { MainMenuScene } from './scenes/MainMenuScene';
import { GameScene } from './scenes/GameScene';
import { RoomMockupScene } from './scenes/RoomMockupScene';

const lang = saveManager.get().settings.language;
document.documentElement.lang = lang;
document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: LAYOUT.width,
  height: LAYOUT.height,
  backgroundColor: PALETTE.navyHex,
  fps: {
    target: 60,
    forceSetTimeOut: false,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: LAYOUT.width,
    height: LAYOUT.height,
  },
  scene: [BootScene, SplashScene, MainMenuScene, GameScene, RoomMockupScene],
};

new Phaser.Game(config);
