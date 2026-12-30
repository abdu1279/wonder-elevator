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

const params = new URLSearchParams(window.location.search);
const rendererType = params.get('renderer') === 'canvas' ? Phaser.CANVAS : Phaser.AUTO;

const config: Phaser.Types.Core.GameConfig = {
  type: rendererType,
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

const game = new Phaser.Game(config);
(window as unknown as { __GAME__?: Phaser.Game }).__GAME__ = game;
