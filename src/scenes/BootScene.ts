import Phaser from 'phaser';
import { PALETTE, LAYOUT } from '../config/gameConfig';
import { preloadGameAssets, registerCharacterAnimations } from '../game/AssetLoader';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public preload(): void {
    // Simple loading bar in palette colors
    const barW = 540;
    const barH = 34;
    const cx = LAYOUT.width / 2;
    const cy = LAYOUT.height / 2;

    const bg = this.add.graphics();
    bg.fillStyle(PALETTE.navy, 1);
    bg.fillRect(0, 0, LAYOUT.width, LAYOUT.height);

    const frame = this.add.graphics();
    frame.lineStyle(4, PALETTE.gold, 1);
    frame.strokeRoundedRect(cx - barW / 2, cy - barH / 2, barW, barH, 16);

    const fill = this.add.graphics();
    this.load.on('progress', (value: number) => {
      fill.clear();
      fill.fillStyle(PALETTE.gold, 1);
      fill.fillRoundedRect(
        cx - barW / 2 + 4,
        cy - barH / 2 + 4,
        Math.max(12, (barW - 8) * value),
        barH - 8,
        12,
      );
    });

    preloadGameAssets(this);
  }

  public create(): void {
    registerCharacterAnimations(this);

    const proceed = () => {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get('scene');
      if (requested === 'menu') {
        this.scene.start('MainMenuScene');
      } else if (requested === 'game') {
        this.scene.start('GameScene', { mode: 'standard' });
      } else if (requested === 'room_mockup') {
        this.scene.start('RoomMockupScene');
      } else {
        this.scene.start('SplashScene');
      }
    };

    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready.then(proceed).catch(proceed);
    } else {
      proceed();
    }
  }
}
