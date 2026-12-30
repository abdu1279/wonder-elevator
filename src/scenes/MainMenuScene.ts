import Phaser from 'phaser';
import { LAYOUT, PALETTE, floorIndexToY } from '../config/gameConfig';
import { BuildingRenderer } from '../game/BuildingRenderer';
import { mountIllustratedCafeRoom, type AnimatedCafeRoom } from '../game/CafeRoomShowcase';
import { charTextureKey } from '../game/AssetLoader';
import { createKenneyButton, createModalCard, createRoundIconButton } from '../game/UIComponents';
import { openSettingsOverlay } from '../game/SettingsOverlay';
import { saveManager } from '../state/saveManager';
import { formatNumber, t } from '../i18n/translations';

export class MainMenuScene extends Phaser.Scene {
  private building!: BuildingRenderer;
  private showcaseCafe!: AnimatedCafeRoom;
  private demoTime = 0;
  private demoElevatorY = floorIndexToY(2);
  private demoDoorProgress = 1;
  private activeModalOpen = false;

  constructor() {
    super('MainMenuScene');
  }

  public create(): void {
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';
    const save = saveManager.get();
    this.activeModalOpen = false;

    // 1. Living cutaway dollhouse building behind the menu
    this.building = new BuildingRenderer(this, LAYOUT.floorCountStart);

    // Mount our illustrated Cozy Cafe room right in the visible middle floor (Floor 3 Left)
    const midFloorBottom = floorIndexToY(2);
    const midFloorTop = midFloorBottom - LAYOUT.floorHeight + 10;
    const leftRoomX = LAYOUT.buildingLeft + 12;
    const shaftLeft = LAYOUT.shaftCenterX - LAYOUT.shaftWidth / 2;
    const leftRoomW = shaftLeft - leftRoomX - 10;
    const roomH = LAYOUT.floorHeight - 22;

    this.showcaseCafe = mountIllustratedCafeRoom(
      this,
      leftRoomX,
      midFloorTop,
      leftRoomW,
      roomH,
      14,
      24,
    );

    // 40% larger Kenney character waving/cheering right in the open middle of the building!
    const wavingY = midFloorBottom - 16;
    const wavingChar = this.add
      .sprite(leftRoomX + leftRoomW * 0.56, wavingY, charTextureKey('femaleAdventurer', 'cheer0'))
      .setOrigin(0.5, 1)
      .setScale(0.95)
      .setDepth(21);
    wavingChar.play('anim_femaleAdventurer_cheer');

    if (!save.settings.reducedMotion) {
      this.tweens.add({
        targets: wavingChar,
        y: wavingY - 8,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Secondary resident on the opposite side of the open middle floor
    const rightRoomX = LAYOUT.shaftCenterX + LAYOUT.shaftWidth / 2 + 10;
    const rightChar = this.add
      .sprite(rightRoomX + 180, wavingY, charTextureKey('malePerson', 'talk'))
      .setOrigin(0.5, 1)
      .setScale(0.92)
      .setFlipX(true)
      .setDepth(21);
    void rightChar;

    // 2. Soft gradient scrim ONLY behind top logo & bottom controls — middle stays crystal clear!
    const scrim = this.add.graphics().setDepth(40);
    scrim.fillGradientStyle(
      PALETTE.navyDeep,
      PALETTE.navyDeep,
      PALETTE.navyDeep,
      PALETTE.navyDeep,
      0.84,
      0.84,
      0.0,
      0.0,
    );
    scrim.fillRect(0, 0, LAYOUT.width, 520);

    scrim.fillGradientStyle(
      PALETTE.navyDeep,
      PALETTE.navyDeep,
      PALETTE.navyDeep,
      PALETTE.navyDeep,
      0.0,
      0.0,
      0.92,
      0.92,
    );
    scrim.fillRect(0, 1140, LAYOUT.width, 780);

    // 3. TOP: Large custom elevator-motif SVG logo dropping in smoothly
    const logoContainer = this.add.container(540, 230).setDepth(55);
    const logoArt = this.add.image(0, 0, 'art_logo_elevator').setOrigin(0.5);
    logoArt.setDisplaySize(860, 382);
    logoContainer.add(logoArt);

    const titleText = this.add
      .text(0, 28, t('gameTitle', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '74px',
        fontStyle: '800',
        color: PALETTE.creamHex,
        stroke: PALETTE.navyDeepHex,
        strokeThickness: 8,
        rtl: isRtl,
      })
      .setOrigin(0.5);
    logoContainer.add(titleText);

    const subText = this.add
      .text(0, 104, t('gameSubtitle', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '28px',
        fontStyle: '700',
        color: PALETTE.goldHex,
      })
      .setOrigin(0.5);
    logoContainer.add(subText);

    // Compact Best Score & Coins pill tucked cleanly below the logo
    const statsPill = this.add.container(540, 446).setDepth(55);
    const pillBg = this.add.graphics();
    pillBg.fillStyle(PALETTE.navy, 0.92);
    pillBg.fillRoundedRect(-270, -34, 540, 68, 34);
    pillBg.lineStyle(4, PALETTE.gold, 1);
    pillBg.strokeRoundedRect(-270, -34, 540, 68, 34);
    statsPill.add(pillBg);

    const statsLabel = `${t('bestScore', lang)}: ${formatNumber(save.bestScore)}   •   ${t('coins', lang)}: ${formatNumber(save.coins)}`;
    const statsTxt = this.add
      .text(0, -1, statsLabel, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '28px',
        fontStyle: '700',
        color: PALETTE.creamHex,
        rtl: isRtl,
      })
      .setOrigin(0.5);
    statsPill.add(statsTxt);

    // 4. BOTTOM: Unified button hierarchy (Coral Play -> Gold Daily -> Row of 4 Navy Round Icon Buttons)
    const menuLayer = this.add.container(0, 0).setDepth(60);

    // Large Coral PLAY button
    const playBtn = createKenneyButton(this, {
      x: 540,
      y: 1358,
      width: 680,
      height: 158,
      label: t('play', lang),
      variant: 'coral',
      fontSize: 60,
      iconKey: 'art_icon_play',
      onClick: () => {
        if (this.activeModalOpen) return;
        this.scene.start('GameScene', { mode: 'standard' });
      },
    });
    menuLayer.add(playBtn);

    // Smaller Gold DAILY CHALLENGE button
    const dailyBtn = createKenneyButton(this, {
      x: 540,
      y: 1536,
      width: 560,
      height: 118,
      label: t('dailyChallenge', lang),
      variant: 'gold',
      fontSize: 40,
      iconKey: 'art_icon_daily',
      onClick: () => {
        if (this.activeModalOpen) return;
        this.scene.start('GameScene', { mode: 'daily' });
      },
    });
    menuLayer.add(dailyBtn);

    // One row of 4 Navy round icon buttons with Cream icons & small labels
    const iconRowY = 1726;
    const roundSize = 132;
    const rowItems: {
      iconKey: string;
      caption: string;
      onClick: () => void;
    }[] = [
      {
        iconKey: 'art_icon_album',
        caption: t('album', lang),
        onClick: () =>
          this.openPreviewModal(
            t('albumPreviewTitle', lang),
            `${t('unlockedCount', lang)}: ${save.seenPassengers.length} / 8`,
          ),
      },
      {
        iconKey: 'art_icon_shop',
        caption: t('shop', lang),
        onClick: () =>
          this.openPreviewModal(
            t('shopPreviewTitle', lang),
            `${t('unlockedCount', lang)}: ${save.unlockedSkins.length} / 8`,
          ),
      },
      {
        iconKey: 'art_icon_achievements',
        caption: t('achievements', lang),
        onClick: () =>
          this.openPreviewModal(
            t('achievementsPreviewTitle', lang),
            `${t('unlockedCount', lang)}: ${save.unlockedAchievements.length} / 15`,
          ),
      },
      {
        iconKey: 'art_icon_settings',
        caption: t('settings', lang),
        onClick: () => {
          if (this.activeModalOpen) return;
          this.activeModalOpen = true;
          openSettingsOverlay(this, {
            onClose: () => {
              this.activeModalOpen = false;
            },
            onLanguageChanged: () => {
              this.scene.restart();
            },
            onResetConfirmed: () => {
              this.scene.restart();
            },
          });
        },
      },
    ];

    const orderedRow = isRtl ? [...rowItems].reverse() : rowItems;
    const colXs = [210, 430, 650, 870];
    const roundButtons: Phaser.GameObjects.Container[] = [];

    orderedRow.forEach((item, idx) => {
      const btn = createRoundIconButton(
        this,
        colXs[idx],
        iconRowY,
        roundSize,
        'navy',
        item.iconKey,
        item.onClick,
        { isImageKey: true, caption: item.caption },
      );
      menuLayer.add(btn);
      roundButtons.push(btn);
    });

    // 5. Entrance Animations: Logo drops in, buttons bounce in one by one
    if (!save.settings.reducedMotion) {
      logoContainer.setY(-220);
      this.tweens.add({
        targets: logoContainer,
        y: 230,
        duration: 540,
        ease: 'Back.easeOut',
      });

      statsPill.setAlpha(0);
      statsPill.setScale(0.85);
      this.tweens.add({
        targets: statsPill,
        alpha: 1,
        scaleX: 1,
        scaleY: 1,
        delay: 220,
        duration: 320,
        ease: 'Back.easeOut',
      });

      const bounceQueue = [playBtn, dailyBtn, ...roundButtons];
      bounceQueue.forEach((btn, idx) => {
        btn.setScale(0);
        this.tweens.add({
          targets: btn,
          scaleX: 1,
          scaleY: 1,
          delay: 260 + idx * 75,
          duration: 360,
          ease: 'Back.easeOut',
        });
      });

      // Gentle breathing pulse on Play button after bounce-in
      this.time.delayedCall(900, () => {
        if (!playBtn.active) return;
        this.tweens.add({
          targets: playBtn,
          scaleX: 1.028,
          scaleY: 1.028,
          duration: 950,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      });
    }

    (window as unknown as { __SCENE_READY__?: string }).__SCENE_READY__ = 'MainMenuScene';
  }

  private openPreviewModal(title: string, subtitle: string): void {
    if (this.activeModalOpen) return;
    this.activeModalOpen = true;
    const lang = saveManager.get().settings.language;
    const { backdrop, panel } = createModalCard(this, 820, 560, title);
    backdrop.setDepth(200);
    panel.setDepth(201);

    const info = this.add
      .text(0, -45, subtitle, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '42px',
        fontStyle: '800',
        color: PALETTE.tealHex,
        rtl: lang === 'ar',
      })
      .setOrigin(0.5);
    panel.add(info);

    const note = this.add
      .text(0, 35, t('comingInStage', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '30px',
        fontStyle: '600',
        color: PALETTE.darkText,
        rtl: lang === 'ar',
      })
      .setOrigin(0.5);
    panel.add(note);

    const closeBtn = createKenneyButton(this, {
      x: 0,
      y: 170,
      width: 340,
      height: 108,
      label: t('close', lang),
      variant: 'coral',
      fontSize: 36,
      onClick: () => {
        backdrop.destroy();
        panel.destroy();
        this.activeModalOpen = false;
      },
    });
    panel.add(closeBtn);
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.demoTime += dt;
    this.showcaseCafe.update(dt);

    // Gentle living elevator patrol centered around the visible middle floors
    const wave = (Math.sin(this.demoTime * 0.42) + 1) / 2;
    const minY = floorIndexToY(3);
    const maxY = floorIndexToY(1);
    this.demoElevatorY = maxY - wave * (maxY - minY);
    const nearestFloor = 1 + Math.round(wave * 2);
    this.demoDoorProgress = Math.abs(1 + wave * 2 - nearestFloor) < 0.12 ? 0.92 : 0.0;

    this.building.update(
      dt,
      (this.demoTime * 0.015) % 1,
      this.demoElevatorY,
      this.demoDoorProgress,
      Math.cos(this.demoTime * 0.85) * 0.22,
      nearestFloor,
      nearestFloor,
      1,
    );
  }
}
