import Phaser from 'phaser';
import { LAYOUT, PALETTE, floorIndexToY, type CharacterSpriteId } from '../config/gameConfig';
import { BuildingRenderer } from '../game/BuildingRenderer';
import { charTextureKey } from '../game/AssetLoader';
import { createKenneyButton, createModalCard } from '../game/UIComponents';
import { openSettingsOverlay } from '../game/SettingsOverlay';
import { saveManager } from '../state/saveManager';
import { formatNumber, t } from '../i18n/translations';

export class MainMenuScene extends Phaser.Scene {
  private building!: BuildingRenderer;
  private demoTime = 0;
  private demoElevatorY = floorIndexToY(1);
  private demoDoorProgress = 1;
  private activeModalOpen = false;

  constructor() {
    super('MainMenuScene');
  }

  public create(): void {
    const lang = saveManager.get().settings.language;
    const save = saveManager.get();
    this.activeModalOpen = false;

    // 1. Living cutaway dollhouse building behind the menu
    this.building = new BuildingRenderer(this, LAYOUT.floorCountStart);

    // Place lively Kenney residents in apartments behind the menu
    const ambientCast: { id: CharacterSpriteId; floor: number; x: number; flipX: boolean; pose: 'idle' | 'talk' | 'cheer0' }[] = [
      { id: 'malePerson', floor: 0, x: 240, flipX: false, pose: 'idle' },
      { id: 'femalePerson', floor: 1, x: 850, flipX: true, pose: 'talk' },
      { id: 'maleAdventurer', floor: 2, x: 220, flipX: false, pose: 'cheer0' },
      { id: 'femaleAdventurer', floor: 3, x: 840, flipX: true, pose: 'idle' },
      { id: 'robot', floor: 4, x: 250, flipX: false, pose: 'cheer0' },
    ];
    for (const actor of ambientCast) {
      const y = floorIndexToY(actor.floor) - 18;
      const sp = this.add
        .sprite(actor.x, y, charTextureKey(actor.id, actor.pose))
        .setOrigin(0.5, 1)
        .setScale(0.72)
        .setFlipX(actor.flipX)
        .setDepth(18);
      if (!save.settings.reducedMotion) {
        this.tweens.add({
          targets: sp,
          y: y - 6,
          duration: 1400 + actor.floor * 180,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }

    // Soft vignette scrim so menu buttons pop clearly while building stays alive behind
    const scrim = this.add.graphics().setDepth(40);
    scrim.fillGradientStyle(PALETTE.navyDeep, PALETTE.navyDeep, PALETTE.navyDeep, PALETTE.navyDeep, 0.72, 0.72, 0.25, 0.25);
    scrim.fillRect(0, 0, LAYOUT.width, 520);
    scrim.fillGradientStyle(PALETTE.navyDeep, PALETTE.navyDeep, PALETTE.navyDeep, PALETTE.navyDeep, 0.15, 0.15, 0.82, 0.82);
    scrim.fillRect(0, 1020, LAYOUT.width, 900);

    // 2. Title banner at top
    const titleGroup = this.add.container(540, 220).setDepth(50);
    const titleCard = this.add.graphics();
    titleCard.fillStyle(PALETTE.navy, 0.94);
    titleCard.fillRoundedRect(-410, -118, 820, 236, 36);
    titleCard.lineStyle(8, PALETTE.gold, 1);
    titleCard.strokeRoundedRect(-410, -118, 820, 236, 36);
    titleGroup.add(titleCard);

    const starLeft = this.add.image(-335, -8, 'ui_star_yellow').setScale(0.78);
    const starRight = this.add.image(335, -8, 'ui_star_yellow').setScale(0.78);
    titleGroup.add([starLeft, starRight]);

    const mainTitle = this.add
      .text(0, -24, t('gameTitle', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '74px',
        fontStyle: '800',
        color: PALETTE.creamHex,
        rtl: lang === 'ar',
      })
      .setOrigin(0.5);
    titleGroup.add(mainTitle);

    const subTitle = this.add
      .text(0, 56, t('gameSubtitle', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '30px',
        fontStyle: '700',
        color: PALETTE.goldHex,
      })
      .setOrigin(0.5);
    titleGroup.add(subTitle);

    // 3. Best Score & Coins ribbon
    const statsBar = this.add.container(540, 398).setDepth(50);
    const statsBg = this.add.graphics();
    statsBg.fillStyle(PALETTE.cream, 0.96);
    statsBg.fillRoundedRect(-310, -44, 620, 88, 28);
    statsBg.lineStyle(5, PALETTE.navy, 1);
    statsBg.strokeRoundedRect(-310, -44, 620, 88, 28);
    statsBar.add(statsBg);

    const bestLabel = `${t('bestScore', lang)}: ${formatNumber(save.bestScore)}   •   ${t('coins', lang)}: ${formatNumber(save.coins)}`;
    const statsText = this.add
      .text(0, 0, bestLabel, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '32px',
        fontStyle: '800',
        color: PALETTE.navyHex,
        rtl: lang === 'ar',
      })
      .setOrigin(0.5);
    statsBar.add(statsText);

    // 4. Primary & Secondary Navigation Buttons (all >= 48dp / >= 120px)
    const menuLayer = this.add.container(0, 0).setDepth(60);

    // Large PLAY button
    const playBtn = createKenneyButton(this, {
      x: 540,
      y: 1210,
      width: 680,
      height: 162,
      label: t('play', lang),
      variant: 'yellow',
      fontSize: 60,
      iconKey: 'ui_icon_play_dark',
      onClick: () => {
        if (this.activeModalOpen) return;
        this.scene.start('GameScene', { mode: 'standard' });
      },
    });
    menuLayer.add(playBtn);

    if (!save.settings.reducedMotion) {
      this.tweens.add({
        targets: playBtn,
        scaleX: 1.025,
        scaleY: 1.025,
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Daily Challenge button
    const dailyBtn = createKenneyButton(this, {
      x: 540,
      y: 1388,
      width: 680,
      height: 126,
      label: t('dailyChallenge', lang),
      variant: 'blue',
      fontSize: 42,
      onClick: () => {
        if (this.activeModalOpen) return;
        this.scene.start('GameScene', { mode: 'daily' });
      },
    });
    menuLayer.add(dailyBtn);

    // 2x2 grid for Album, Shop, Achievements, Settings
    const colLeft = 362;
    const colRight = 718;
    const row1 = 1546;
    const row2 = 1694;

    const albumBtn = createKenneyButton(this, {
      x: lang === 'ar' ? colRight : colLeft,
      y: row1,
      width: 328,
      height: 122,
      label: t('album', lang),
      variant: 'blue',
      fontSize: 36,
      onClick: () => this.openPreviewModal(t('albumPreviewTitle', lang), `${t('unlockedCount', lang)}: ${save.seenPassengers.length} / 8`),
    });

    const shopBtn = createKenneyButton(this, {
      x: lang === 'ar' ? colLeft : colRight,
      y: row1,
      width: 328,
      height: 122,
      label: t('shop', lang),
      variant: 'yellow',
      fontSize: 36,
      onClick: () => this.openPreviewModal(t('shopPreviewTitle', lang), `${t('unlockedCount', lang)}: ${save.unlockedSkins.length} / 8`),
    });

    const achBtn = createKenneyButton(this, {
      x: lang === 'ar' ? colRight : colLeft,
      y: row2,
      width: 328,
      height: 122,
      label: t('achievements', lang),
      variant: 'blue',
      fontSize: 34,
      onClick: () => this.openPreviewModal(t('achievementsPreviewTitle', lang), `${t('unlockedCount', lang)}: ${save.unlockedAchievements.length} / 15`),
    });

    const settingsBtn = createKenneyButton(this, {
      x: lang === 'ar' ? colLeft : colRight,
      y: row2,
      width: 328,
      height: 122,
      label: t('settings', lang),
      variant: 'grey',
      fontSize: 36,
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
    });

    menuLayer.add([albumBtn, shopBtn, achBtn, settingsBtn]);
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
      variant: 'yellow',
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

    // Gentle living elevator patrol in the background
    const wave = (Math.sin(this.demoTime * 0.45) + 1) / 2;
    const minY = floorIndexToY(4);
    const maxY = floorIndexToY(0);
    this.demoElevatorY = maxY - wave * (maxY - minY);
    const nearestFloor = Math.round(wave * 4);
    this.demoDoorProgress = Math.abs(wave * 4 - nearestFloor) < 0.08 ? 0.9 : 0.0;

    this.building.update(
      dt,
      (this.demoTime * 0.015) % 1,
      this.demoElevatorY,
      this.demoDoorProgress,
      Math.cos(this.demoTime * 0.9) * 0.25,
      nearestFloor,
      nearestFloor,
      2,
    );
  }
}
