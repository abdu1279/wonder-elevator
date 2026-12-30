import Phaser from 'phaser';
import { LAYOUT, PALETTE } from '../config/gameConfig';
import { saveManager } from '../state/saveManager';
import { t } from '../i18n/translations';
import { soundFX } from '../game/SoundFX';

export class SplashScene extends Phaser.Scene {
  constructor() {
    super('SplashScene');
  }

  public create(): void {
    const lang = saveManager.get().settings.language;

    // Warm cream background behind the elevator doors
    const bg = this.add.graphics();
    bg.fillGradientStyle(PALETTE.navy, PALETTE.navy, PALETTE.navyDeep, PALETTE.navyDeep, 1);
    bg.fillRect(0, 0, LAYOUT.width, LAYOUT.height);

    // Subtle radial glow behind logo
    const glow = this.add.circle(540, 920, 320, PALETTE.gold, 0.14);
    this.tweens.add({
      targets: glow,
      scaleX: 1.12,
      scaleY: 1.12,
      alpha: 0.22,
      duration: 900,
      yoyo: true,
      repeat: -1,
    });

    // Logo emblem revealed when doors slide open
    const logoContainer = this.add.container(540, 920).setScale(0.92);
    const badge = this.add.graphics();
    badge.fillStyle(PALETTE.cream, 1);
    badge.fillRoundedRect(-360, -170, 720, 340, 44);
    badge.lineStyle(10, PALETTE.gold, 1);
    badge.strokeRoundedRect(-360, -170, 720, 340, 44);
    logoContainer.add(badge);

    const star = this.add.image(0, -170, 'ui_star_yellow').setScale(1.15);
    logoContainer.add(star);

    const title = this.add
      .text(0, -32, t('gameTitle', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '78px',
        fontStyle: '800',
        color: PALETTE.navyHex,
        rtl: lang === 'ar',
      })
      .setOrigin(0.5);
    logoContainer.add(title);

    const subtitle = this.add
      .text(0, 62, t('gameSubtitle', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '34px',
        fontStyle: '700',
        color: PALETTE.tealHex,
      })
      .setOrigin(0.5);
    logoContainer.add(subtitle);

    // Elevator doors covering the full screen initially
    const leftDoor = this.add.graphics().setDepth(10);
    leftDoor.fillStyle(0x2d4166, 1);
    leftDoor.fillRect(0, 0, 540, LAYOUT.height);
    leftDoor.lineStyle(12, PALETTE.gold, 1);
    leftDoor.strokeRect(12, 12, 524, LAYOUT.height - 24);
    leftDoor.fillStyle(PALETTE.navyDeep, 0.45);
    leftDoor.fillRoundedRect(90, 260, 360, 1400, 24);

    const rightDoor = this.add.graphics().setDepth(10);
    rightDoor.fillStyle(0x2d4166, 1);
    rightDoor.fillRect(540, 0, 540, LAYOUT.height);
    rightDoor.lineStyle(12, PALETTE.gold, 1);
    rightDoor.strokeRect(544, 12, 524, LAYOUT.height - 24);
    rightDoor.fillStyle(PALETTE.navyDeep, 0.45);
    rightDoor.fillRoundedRect(630, 260, 360, 1400, 24);

    // Brass dial above doors
    const dial = this.add.container(540, 140).setDepth(20);
    const dialBg = this.add.graphics();
    dialBg.fillStyle(PALETTE.navy, 1);
    dialBg.fillCircle(0, 0, 74);
    dialBg.lineStyle(8, PALETTE.gold, 1);
    dialBg.strokeCircle(0, 0, 74);
    const dialText = this.add
      .text(0, 2, '★', {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '58px',
        fontStyle: '800',
        color: PALETTE.goldHex,
      })
      .setOrigin(0.5);
    dial.add([dialBg, dialText]);

    const openDoors = () => {
      soundFX.bellDing();
      this.tweens.add({
        targets: leftDoor,
        x: -560,
        duration: 620,
        ease: 'Cubic.easeInOut',
      });
      this.tweens.add({
        targets: rightDoor,
        x: 560,
        duration: 620,
        ease: 'Cubic.easeInOut',
      });
      this.tweens.add({
        targets: logoContainer,
        scaleX: 1,
        scaleY: 1,
        duration: 550,
        ease: 'Back.easeOut',
      });
      this.time.delayedCall(1250, () => {
        this.scene.start('MainMenuScene');
      });
    };

    // Allow skipping splash on tap
    this.input.once('pointerdown', () => {
      this.scene.start('MainMenuScene');
    });

    this.time.delayedCall(380, openDoors);
  }
}
