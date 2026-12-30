import Phaser from 'phaser';
import { LAYOUT, PALETTE } from '../config/gameConfig';
import { mountIllustratedCafeRoom, type AnimatedCafeRoom } from '../game/CafeRoomShowcase';
import { charTextureKey } from '../game/AssetLoader';
import { openSettingsOverlay } from '../game/SettingsOverlay';
import {
  openAchievementsOverlay,
  openAlbumOverlay,
  openDailyHubOverlay,
  openLevelsOverlay,
  openShopOverlay,
} from '../game/ProgressionOverlays';
import { soundFX } from '../game/SoundFX';
import { saveManager } from '../state/saveManager';
import { formatNumber, t, type Language } from '../i18n/translations';
import { profileApi } from '../services/profileApi';
import { openLeaderboardModal, openProfileModal } from '../ui/ProfileDomModal';

interface ParallaxCloud {
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  speed: number;
}

interface SparkleParticle {
  gfx: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

export class MainMenuScene extends Phaser.Scene {
  private cafeRoom!: AnimatedCafeRoom;
  private clouds: ParallaxCloud[] = [];
  private sparkles: SparkleParticle[] = [];
  private sunRays!: Phaser.GameObjects.Graphics;
  private dialNeedle!: Phaser.GameObjects.Graphics;
  private junglePlant!: Phaser.GameObjects.Image;
  private jungleLamp!: Phaser.GameObjects.Image;
  private heroLeftDoor!: Phaser.GameObjects.Container;
  private heroRightDoor!: Phaser.GameObjects.Container;
  private heroDoorFlash!: Phaser.GameObjects.Rectangle;
  private coinGaugePos = { x: 260, y: 1152 };
  private activeModalOpen = false;
  private transitioning = false;
  private elapsed = 0;

  constructor() {
    super('MainMenuScene');
  }

  public create(): void {
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';
    const save = saveManager.get();
    const reducedMotion = save.settings.reducedMotion;
    this.activeModalOpen = false;
    this.transitioning = false;
    this.clouds = [];
    this.sparkles = [];
    this.elapsed = 0;

    // 1. SUNLIT SKY + PARALLAX CLOUDS (Depth 0..6)
    this.buildSkyAndParallaxClouds();

    // 2. DOLLHOUSE BUILDING ARCHITECTURE + FLANKING ILLUSTRATED ROOMS (Depth 10..26)
    this.buildCutawayBuildingAndRooms();

    // 3. GRAND HERO ELEVATOR IN THE CENTER WITH OPENING DOORS & WAVING CHARACTERS (Depth 28..45)
    this.buildHeroElevator(reducedMotion);

    // 4. TOP HERO LOGO (Lalezar + Gold Gradient + Thick Dark Outline + Drop Shadow + Live Dial) (Depth 60)
    this.buildHeroLogo(lang, isRtl, reducedMotion);

    // 5. INTEGRATED 3D BRASS ELEVATOR CONTROL PANEL AT BOTTOM (Depth 55..75)
    this.buildElevatorControlPanel(lang, isRtl, save, reducedMotion);

    // 6. TOP PROFILE & GLOBAL LEADERBOARD PILLS (Depth 85)
    this.buildProfileAndLeaderboardBar(lang, isRtl);

    // Trigger hero door opening & celebratory coin burst right after logo lands
    this.time.delayedCall(550, () => {
      if (!this.scene.isActive()) return;
      this.openHeroDoorsAndCelebrate(reducedMotion);
    });

    // Show Create Player / Guest Mode onboarding once for new players
    const params = new URLSearchParams(window.location.search);
    if (!profileApi.hasSeenOnboarding() && params.get('onboarding') !== '0') {
      this.time.delayedCall(420, () => {
        if (!this.scene.isActive() || this.activeModalOpen) return;
        this.activeModalOpen = true;
        openProfileModal({
          onClose: () => {
            this.activeModalOpen = false;
          },
          onAuthChanged: () => {
            if (this.scene.isActive()) this.scene.restart();
          },
        });
      });
    }

    (window as unknown as { __SCENE_READY__?: string }).__SCENE_READY__ = 'MainMenuScene';
  }

  private buildProfileAndLeaderboardBar(lang: Language, isRtl: boolean): void {
    const session = profileApi.getSession();
    const isOnline = profileApi.isSignedIn();
    const barY = 70;
    const profileX = isRtl ? 892 : 188;
    const lbX = isRtl ? 188 : 892;

    const makePill = (
      x: number,
      label: string,
      iconKey: string,
      accentColor: number,
      onClick: () => void,
    ) => {
      const c = this.add.container(x, barY).setDepth(85);
      const w = 316;
      const h = 76;
      const bg = this.add.graphics();
      bg.fillStyle(0x0b1220, 0.45);
      bg.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, 24);
      bg.fillStyle(PALETTE.navyDeep, 0.96);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 24);
      bg.lineStyle(4, accentColor, 1);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 24);

      const ic = this.add.image(isRtl ? w / 2 - 42 : -w / 2 + 42, 0, iconKey).setDisplaySize(44, 44);
      const txt = this.add
        .text(isRtl ? -20 : 20, -1, label, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '27px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          rtl: isRtl,
        })
        .setOrigin(0.5);
      c.add([bg, ic, txt]);
      c.setSize(w, h);
      c.setInteractive({ useHandCursor: true });
      this.wireJuicyButton(c, onClick);
      return c;
    };

    const profileLabel = isOnline
      ? (session.nickname || '').slice(0, 12)
      : lang === 'ar'
        ? 'ملف / ضيف'
        : 'Profile / Guest';
    makePill(profileX, profileLabel, 'icon_users', isOnline ? PALETTE.teal : PALETTE.gold, () => {
      if (this.activeModalOpen || this.transitioning) return;
      this.activeModalOpen = true;
      openProfileModal({
        onClose: () => {
          this.activeModalOpen = false;
        },
        onAuthChanged: () => {
          if (this.scene.isActive()) this.scene.restart();
        },
      });
    });

    const lbLabel = lang === 'ar' ? 'الصدارة' : 'Leaderboard';
    makePill(lbX, lbLabel, 'icon_trophy', PALETTE.gold, () => {
      if (this.activeModalOpen || this.transitioning) return;
      this.activeModalOpen = true;
      openLeaderboardModal({
        onClose: () => {
          this.activeModalOpen = false;
        },
        onOpenProfile: () => {
          openProfileModal({
            onClose: () => {
              this.activeModalOpen = false;
            },
            onAuthChanged: () => {
              if (this.scene.isActive()) this.scene.restart();
            },
          });
        },
      });
    });
  }

  private buildSkyAndParallaxClouds(): void {
    const sky = this.add.graphics().setDepth(0);
    sky.fillGradientStyle(0x47a0db, 0x47a0db, 0xc7effa, 0xfff0cc, 1);
    sky.fillRect(0, 0, LAYOUT.width, 620);

    // Rotating soft sunbeams behind the building roof
    this.sunRays = this.add.graphics().setPosition(540, 340).setDepth(1);
    this.sunRays.fillStyle(0xfff6d1, 0.22);
    for (let i = 0; i < 12; i++) {
      const a1 = (i * Math.PI * 2) / 12;
      const a2 = a1 + 0.14;
      this.sunRays.fillTriangle(
        0,
        0,
        Math.cos(a1) * 760,
        Math.sin(a1) * 760,
        Math.cos(a2) * 760,
        Math.sin(a2) * 760,
      );
    }

    // Two parallax cloud layers moving at different speeds
    const cloudSpecs = [
      { x: 140, y: 120, scale: 0.72, speed: 14, alpha: 0.55, depth: 2 },
      { x: 860, y: 165, scale: 0.65, speed: 11, alpha: 0.5, depth: 2 },
      { x: 460, y: 95, scale: 0.85, speed: 18, alpha: 0.6, depth: 2 },
      { x: 180, y: 270, scale: 1.05, speed: 30, alpha: 0.82, depth: 3 },
      { x: 920, y: 245, scale: 0.95, speed: 26, alpha: 0.78, depth: 3 },
    ];

    for (const c of cloudSpecs) {
      const g = this.add.graphics().setDepth(c.depth);
      g.fillStyle(0xffffff, c.alpha);
      g.fillCircle(0, 0, 36 * c.scale);
      g.fillCircle(32 * c.scale, -12 * c.scale, 44 * c.scale);
      g.fillCircle(72 * c.scale, -4 * c.scale, 34 * c.scale);
      g.fillCircle(-32 * c.scale, 4 * c.scale, 28 * c.scale);
      g.fillRoundedRect(-56 * c.scale, 2 * c.scale, 152 * c.scale, 26 * c.scale, 13 * c.scale);
      g.setPosition(c.x, c.y);
      this.clouds.push({ gfx: g, x: c.x, y: c.y, speed: c.speed });
    }
  }

  private buildCutawayBuildingAndRooms(): void {
    const bLeft = 22;
    const bRight = 1058;
    const bWidth = bRight - bLeft;
    const roofY = 390;
    const consoleTopY = 1096;

    // Outer architectural dollhouse masonry shell
    const shell = this.add.graphics().setDepth(10);
    shell.fillStyle(PALETTE.navy, 1);
    shell.fillRoundedRect(bLeft - 8, roofY, bWidth + 16, consoleTopY - roofY + 20, {
      tl: 24,
      tr: 24,
      bl: 0,
      br: 0,
    });
    // Ornate roof cornice & brass trim
    shell.fillStyle(0x344a70, 1);
    shell.fillRoundedRect(bLeft - 18, roofY - 18, bWidth + 36, 30, 12);
    shell.lineStyle(4, PALETTE.navyDeep, 1);
    shell.strokeRoundedRect(bLeft - 18, roofY - 18, bWidth + 36, 30, 12);
    shell.fillStyle(PALETTE.gold, 1);
    shell.fillRect(bLeft - 6, roofY + 8, bWidth + 12, 8);

    // Flanking room geometry around the grand center Hero Elevator (x = 326..754, width 428)
    const leftX = bLeft + 10;
    const roomW = 290;
    const rightX = bRight - 10 - roomW;

    const upperY = 434;
    const upperH = 310;
    const lowerY = 762;
    const lowerH = 316;

    // Upper-Left: Illustrated Cozy Cafe (living curtains, lamps, steam, cat, clock, plant)
    this.cafeRoom = mountIllustratedCafeRoom(this, leftX, upperY, roomW, upperH, 14, 24);

    // Upper-Right: Illustrated Jungle Plant Room (distinct, non-mirrored!)
    const jungleImg = this.add
      .image(rightX, upperY, 'art_jungle_back')
      .setOrigin(0, 0)
      .setDisplaySize(roomW, upperH)
      .setDepth(14);
    void jungleImg;

    // Living swaying plant & glowing lamp inside Upper-Right Jungle Room
    this.jungleLamp = this.add
      .image(rightX + 95, upperY, 'art_prop_lamp')
      .setOrigin(0.5, 0)
      .setDisplaySize(54, 66)
      .setDepth(16);
    this.junglePlant = this.add
      .image(rightX + 218, upperY + upperH - 22, 'art_prop_plant')
      .setOrigin(0.5, 1)
      .setDisplaySize(76, 92)
      .setDepth(18);

    // Lower-Left: Grand Library (distinct, zero repeats!)
    this.add
      .image(leftX, lowerY, 'art_room_library')
      .setOrigin(0, 0)
      .setDisplaySize(roomW, lowerH)
      .setDepth(14);

    // Lower-Right: Music Studio (distinct, zero repeats!)
    this.add
      .image(rightX, lowerY, 'art_room_music_studio')
      .setOrigin(0, 0)
      .setDisplaySize(roomW, lowerH)
      .setDepth(14);

    // Add a small resident with soft ground shadow on Lower-Left (scaled so furniture stays visible!)
    const sideCharY = lowerY + lowerH - 24;
    this.add
      .ellipse(leftX + 188, sideCharY - 2, 74, 18, PALETTE.navyDeep, 0.34)
      .setDepth(19);
    const sideChar = this.add
      .sprite(leftX + 188, sideCharY, charTextureKey('maleAdventurer', 'idle'))
      .setOrigin(0.5, 1)
      .setScale(0.68)
      .setDepth(20);
    this.tweens.add({
      targets: sideChar,
      y: sideCharY - 4,
      duration: 1350,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Cozy cat napping in Lower-Right
    this.add
      .image(rightX + 225, lowerY + lowerH - 22, 'art_prop_cat')
      .setOrigin(0.5, 1)
      .setDisplaySize(72, 54)
      .setDepth(20);

    // Floor slab divider between upper and lower flanking rooms
    const divider = this.add.graphics().setDepth(25);
    divider.fillStyle(PALETTE.navy, 1);
    divider.fillRect(leftX - 4, upperY + upperH, roomW + 8, 18);
    divider.fillRect(rightX - 4, upperY + upperH, roomW + 8, 18);
    divider.fillStyle(PALETTE.gold, 0.85);
    divider.fillRect(leftX, upperY + upperH + 14, roomW, 4);
    divider.fillRect(rightX, upperY + upperH + 14, roomW, 4);
  }

  private buildHeroElevator(reducedMotion: boolean): void {
    const cx = 540;
    const shaftW = 420;
    const shaftTop = 422;
    const shaftBottom = 1094;
    const cabW = 376;
    const cabH = 548;
    const cabBottom = 1076;
    const cabTop = cabBottom - cabH;

    // Deep recessed central elevator shaft surround
    const shaftGfx = this.add.graphics().setDepth(26);
    shaftGfx.fillStyle(0x141e30, 1);
    shaftGfx.fillRect(cx - shaftW / 2, shaftTop, shaftW, shaftBottom - shaftTop);
    // Brass vertical pilasters framing the Hero Elevator
    shaftGfx.fillStyle(0x2d4166, 1);
    shaftGfx.fillRect(cx - shaftW / 2 - 8, shaftTop, 22, shaftBottom - shaftTop);
    shaftGfx.fillRect(cx + shaftW / 2 - 14, shaftTop, 22, shaftBottom - shaftTop);
    shaftGfx.fillStyle(PALETTE.gold, 1);
    shaftGfx.fillRect(cx - shaftW / 2 + 10, shaftTop, 6, shaftBottom - shaftTop);
    shaftGfx.fillRect(cx + shaftW / 2 - 16, shaftTop, 6, shaftBottom - shaftTop);

    // Hero Elevator Cab Interior (warm golden-lit sanctuary)
    const cabGfx = this.add.graphics().setDepth(28);
    cabGfx.fillGradientStyle(0xfff7e2, 0xfff7e2, 0xf2d7ab, 0xf2d7ab, 1);
    cabGfx.fillRoundedRect(cx - cabW / 2, cabTop, cabW, cabH, 20);
    // Wood wainscoting inside hero cab
    cabGfx.fillStyle(0x9e6238, 1);
    cabGfx.fillRect(cx - cabW / 2 + 10, cabBottom - 165, cabW - 20, 150);
    cabGfx.fillStyle(0x7d4b28, 1);
    cabGfx.fillRect(cx - cabW / 2 + 22, cabBottom - 150, 102, 120);
    cabGfx.fillRect(cx - 52, cabBottom - 150, 104, 120);
    cabGfx.fillRect(cx + 64, cabBottom - 150, 102, 120);
    // Plush coral carpet & brass threshold
    cabGfx.fillStyle(PALETTE.coral, 1);
    cabGfx.fillRect(cx - cabW / 2 + 8, cabBottom - 26, cabW - 16, 20);
    cabGfx.fillStyle(PALETTE.gold, 1);
    cabGfx.fillRect(cx - cabW / 2 + 18, cabBottom - 172, cabW - 36, 10);
    // Warm overhead dome light cone
    cabGfx.fillStyle(PALETTE.gold, 0.24);
    cabGfx.fillTriangle(cx, cabTop + 34, cx - cabW / 2 + 18, cabBottom - 26, cx + cabW / 2 - 18, cabBottom - 26);
    cabGfx.fillStyle(0xfff5ba, 1);
    cabGfx.fillRoundedRect(cx - 64, cabTop + 14, 128, 24, 12);
    cabGfx.lineStyle(4, PALETTE.navy, 1);
    cabGfx.strokeRoundedRect(cx - 64, cabTop + 14, 128, 24, 12);

    // TWO CHEERFUL WAVING KENNEY CHARACTERS INSIDE THE HERO ELEVATOR!
    // Scaled cleanly (~0.92 & 0.88) so they fit inside the cab without hiding the brass handrail/lamp,
    // with soft ground shadows and baked dark outlines!
    const floorY = cabBottom - 22;

    // Ground shadows
    this.add.ellipse(cx - 72, floorY - 2, 108, 24, PALETTE.navyDeep, 0.36).setDepth(30);
    this.add.ellipse(cx + 76, floorY - 2, 104, 24, PALETTE.navyDeep, 0.36).setDepth(30);

    const heroChar1 = this.add
      .sprite(cx - 72, floorY, charTextureKey('femaleAdventurer', 'cheer0'))
      .setOrigin(0.5, 1)
      .setScale(0.96)
      .setDepth(31);
    heroChar1.play('anim_femaleAdventurer_cheer');

    const heroChar2 = this.add
      .sprite(cx + 76, floorY, charTextureKey('malePerson', 'cheer0'))
      .setOrigin(0.5, 1)
      .setScale(0.92)
      .setFlipX(true)
      .setDepth(31);
    heroChar2.play('anim_malePerson_cheer');

    if (!reducedMotion) {
      this.tweens.add({
        targets: heroChar1,
        y: floorY - 12,
        duration: 620,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: heroChar2,
        y: floorY - 10,
        duration: 680,
        delay: 240,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Golden reveal flash overlay inside cab doorway
    this.heroDoorFlash = this.add
      .rectangle(cx, cabTop + cabH / 2, cabW, cabH, 0xfff3b0, 0)
      .setDepth(33);

    const halfW = cabW / 2;
    const makeDoorHalf = (isLeft: boolean): Phaser.GameObjects.Container => {
      // Anchor at outer edge (left edge for left door, right edge for right door)
      // so scaling X retracts the doors cleanly into the brass pilasters with zero overlap!
      const anchorX = isLeft ? cx - halfW : cx + halfW;
      const container = this.add.container(anchorX, cabTop + cabH / 2);
      container.setDepth(35);

      const g = this.add.graphics();
      const x0 = isLeft ? 0 : -halfW;
      // Brushed navy steel door body
      g.fillGradientStyle(0x3a527a, 0x2c4063, 0x23324d, 0x1b273d, 1);
      g.fillRect(x0, -cabH / 2, halfW, cabH);
      // Brass double border
      g.lineStyle(6, PALETTE.gold, 1);
      g.strokeRect(x0 + 4, -cabH / 2 + 4, halfW - 8, cabH - 8);
      // Frosted arched peek window
      g.fillStyle(0x9ee0f5, 0.34);
      g.fillRoundedRect(x0 + 24, -cabH / 2 + 54, halfW - 48, 190, 22);
      g.lineStyle(4, PALETTE.gold, 0.85);
      g.strokeRoundedRect(x0 + 24, -cabH / 2 + 54, halfW - 48, 190, 22);
      // Decorative lower panel & brass handle
      g.fillStyle(0x1b2840, 0.55);
      g.fillRoundedRect(x0 + 24, 30, halfW - 48, 180, 14);
      const handleX = isLeft ? halfW - 22 : -halfW + 22;
      g.fillStyle(PALETTE.gold, 1);
      g.fillRoundedRect(handleX - 6, -12, 12, 64, 6);
      g.lineStyle(2.5, PALETTE.navyDeep, 1);
      g.strokeRoundedRect(handleX - 6, -12, 12, 64, 6);

      container.add(g);
      return container;
    };

    this.heroLeftDoor = makeDoorHalf(true);
    this.heroRightDoor = makeDoorHalf(false);

    // Ornate outer brass cab frame & illuminated floor indicator header above doors
    const frameGfx = this.add.graphics().setDepth(38);
    frameGfx.lineStyle(10, PALETTE.navyDeep, 1);
    frameGfx.strokeRoundedRect(cx - cabW / 2 - 4, cabTop - 4, cabW + 8, cabH + 8, 22);
    frameGfx.lineStyle(6, PALETTE.gold, 1);
    frameGfx.strokeRoundedRect(cx - cabW / 2, cabTop, cabW, cabH, 18);

    // Illuminated brass arch transom above hero doors
    frameGfx.fillStyle(PALETTE.navy, 1);
    frameGfx.fillRoundedRect(cx - 118, cabTop - 78, 236, 66, 20);
    frameGfx.lineStyle(5, PALETTE.gold, 1);
    frameGfx.strokeRoundedRect(cx - 118, cabTop - 78, 236, 66, 20);

    // 5 tiny floor indicator bulbs on transom (middle ★ glowing gold)
    const bulbLabels = ['1', '2', '★', '4', '5'];
    bulbLabels.forEach((lbl, idx) => {
      const bx = cx - 82 + idx * 41;
      const isStar = lbl === '★';
      this.add
        .circle(bx, cabTop - 45, isStar ? 18 : 13, isStar ? PALETTE.gold : 0x1a263b, 1)
        .setStrokeStyle(2.5, PALETTE.gold, isStar ? 1 : 0.65)
        .setDepth(39);
      this.add
        .text(bx, cabTop - 45, lbl, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: isStar ? '24px' : '18px',
          fontStyle: '800',
          color: isStar ? PALETTE.navyDeepHex : PALETTE.creamHex,
        })
        .setOrigin(0.5)
        .setDepth(40);
    });
  }

  private buildHeroLogo(lang: 'ar' | 'en', isRtl: boolean, reducedMotion: boolean): void {
    const logoContainer = this.add.container(540, 212).setDepth(60);

    const logoArt = this.add.image(0, 0, 'art_logo_elevator').setOrigin(0.5);
    logoArt.setDisplaySize(860, 382);
    logoContainer.add(logoArt);

    // Live animated brass dial needle sweeping to ★
    this.dialNeedle = this.add.graphics();
    this.dialNeedle.setPosition(0, -61);
    this.dialNeedle.fillStyle(PALETTE.coral, 1);
    this.dialNeedle.fillTriangle(-7, 0, 7, 0, 0, -56);
    this.dialNeedle.lineStyle(3, PALETTE.navyDeep, 1);
    this.dialNeedle.strokeTriangle(-7, 0, 7, 0, 0, -56);
    this.dialNeedle.fillStyle(PALETTE.gold, 1);
    this.dialNeedle.fillCircle(0, 0, 12);
    this.dialNeedle.lineStyle(3.5, PALETTE.navyDeep, 1);
    this.dialNeedle.strokeCircle(0, 0, 12);
    logoContainer.add(this.dialNeedle);

    // TITLE in LALEZAR with thick dark outline, drop shadow, and REAL GOLD GRADIENT!
    const titleText = this.add
      .text(0, 32, t('gameTitle', lang), {
        fontFamily: isRtl ? '"Lalezar", "Baloo Bhaijaan 2", sans-serif' : '"Lalezar", sans-serif',
        fontSize: isRtl ? '86px' : '74px',
        color: '#F2B441',
        stroke: '#141E30',
        strokeThickness: 15,
        shadow: {
          offsetX: 0,
          offsetY: 9,
          color: '#0B1220',
          blur: 8,
          stroke: true,
          fill: true,
        },
        padding: { top: 14, bottom: 14, left: 20, right: 20 },
        rtl: isRtl,
      })
      .setOrigin(0.5);

    // Apply vertical metallic gold gradient to the title fill!
    const grad = titleText.context.createLinearGradient(0, 14, 0, 102);
    grad.addColorStop(0, '#FFF8C4');
    grad.addColorStop(0.42, '#FFD24C');
    grad.addColorStop(0.75, '#F2A922');
    grad.addColorStop(1, '#C46F0C');
    titleText.setFill(grad);
    logoContainer.add(titleText);

    const subText = this.add
      .text(0, 114, t('gameSubtitle', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '30px',
        fontStyle: '800',
        color: PALETTE.creamHex,
        stroke: '#141E30',
        strokeThickness: 7,
      })
      .setOrigin(0.5);
    logoContainer.add(subText);

    if (!reducedMotion) {
      logoContainer.setY(-220);
      this.tweens.add({
        targets: logoContainer,
        y: 212,
        duration: 560,
        ease: 'Back.easeOut',
      });
      this.dialNeedle.setRotation(-1.1);
      this.tweens.add({
        targets: this.dialNeedle,
        rotation: 0,
        delay: 280,
        duration: 650,
        ease: 'Back.easeOut',
      });
    }
  }

  private buildElevatorControlPanel(
    lang: 'ar' | 'en',
    isRtl: boolean,
    save: ReturnType<typeof saveManager.get>,
    reducedMotion: boolean,
  ): void {
    const panelTop = 1094;
    const panelH = LAYOUT.height - panelTop;

    // Tactile Brass & Navy Elevator Control Console Faceplate (NO dark overlay over art!)
    const consoleGfx = this.add.graphics().setDepth(50);
    // Main navy brushed-metal faceplate
    consoleGfx.fillGradientStyle(0x283b5c, 0x283b5c, 0x162238, 0x162238, 1);
    consoleGfx.fillRect(0, panelTop, LAYOUT.width, panelH);

    // Subtle recessed side brass pinstripe framing
    consoleGfx.lineStyle(4, PALETTE.gold, 0.32);
    consoleGfx.strokeRoundedRect(26, panelTop + 26, LAYOUT.width - 52, panelH - 46, 28);

    // Heavy 3D brass sill beam separating the lobby floor from the control console
    consoleGfx.fillGradientStyle(0xffe699, 0xffe699, 0xb87614, 0xb87614, 1);
    consoleGfx.fillRect(0, panelTop - 8, LAYOUT.width, 22);
    consoleGfx.lineStyle(4, PALETTE.navyDeep, 1);
    consoleGfx.lineBetween(0, panelTop - 8, LAYOUT.width, panelTop - 8);
    consoleGfx.lineBetween(0, panelTop + 14, LAYOUT.width, panelTop + 14);

    // Corner brass rivets on the control panel
    const rivetPos = [
      [52, panelTop + 52],
      [LAYOUT.width - 52, panelTop + 52],
      [52, LAYOUT.height - 46],
      [LAYOUT.width - 52, LAYOUT.height - 46],
    ];
    for (const [rx, ry] of rivetPos) {
      consoleGfx.fillStyle(PALETTE.gold, 1);
      consoleGfx.fillCircle(rx, ry, 8);
      consoleGfx.lineStyle(2.5, PALETTE.navyDeep, 1);
      consoleGfx.strokeCircle(rx, ry, 8);
    }

    // Best Score & Coins Brass-Rimmed Gauges at top of console (y = 1164)
    const gaugeY = 1164;
    const drawGauge = (cx: number, label: string, value: string, iconKey: string) => {
      const g = this.add.graphics().setDepth(54);
      g.fillStyle(0x111a2b, 1);
      g.fillRoundedRect(cx - 210, gaugeY - 36, 420, 72, 22);
      g.lineStyle(4, PALETTE.gold, 0.9);
      g.strokeRoundedRect(cx - 210, gaugeY - 36, 420, 72, 22);

      this.add.image(cx - 166, gaugeY, iconKey).setDisplaySize(44, 44).setDepth(55);
      this.add
        .text(cx + 18, gaugeY - 2, `${label}: ${value}`, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '30px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          rtl: isRtl,
        })
        .setOrigin(0.5)
        .setDepth(55);
    };

    const bestX = isRtl ? 770 : 310;
    const coinX = isRtl ? 310 : 770;
    this.coinGaugePos = { x: coinX - 166, y: gaugeY };
    drawGauge(bestX, t('bestScore', lang), formatNumber(save.bestScore), 'ui_star_yellow');
    drawGauge(coinX, t('coins', lang), formatNumber(save.coins), 'art_coin_gold');

    // === HERO 3D GLOSSY BRASS PLAY BUTTON (part of the control panel!) ===
    const playContainer = this.add.container(540, 1344).setDepth(62);
    // Warm ambient glow behind brass button
    const playGlow = this.add.ellipse(0, 0, 620, 210, PALETTE.gold, 0.22);
    playContainer.add(playGlow);

    const playArt = this.add.image(0, 0, 'art_btn_brass_play').setDisplaySize(590, 226);
    playContainer.add(playArt);

    const playLabel = this.add
      .text(isRtl ? -26 : 26, -8, t('play', lang), {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: isRtl ? '90px' : '74px',
        color: '#FFF8D6',
        stroke: '#5C1B14',
        strokeThickness: 12,
        shadow: {
          offsetX: 0,
          offsetY: 6,
          color: '#3D100B',
          blur: 4,
          stroke: true,
          fill: true,
        },
        padding: { top: 8, bottom: 8, left: 16, right: 16 },
        rtl: isRtl,
      })
      .setOrigin(0.5);
    playContainer.add(playLabel);

    const playTri = this.add
      .image(isRtl ? 172 : -172, -6, 'art_icon_play')
      .setDisplaySize(64, 64);
    playContainer.add(playTri);

    playContainer.setSize(590, 210);
    playContainer.setInteractive({ useHandCursor: true });
    this.wireJuicyButton(playContainer, () => {
      if (this.activeModalOpen || this.transitioning) return;
      this.transitionToGame('standard');
    });

    // === SIDE-BY-SIDE CHUNKY 3D GOLD BUTTONS: LEVELS (30) & DAILY HUB ===
    saveManager.ensureDailyFresh();
    const levelsX = isRtl ? 775 : 305;
    const dailyX = isRtl ? 305 : 775;

    const levelsContainer = this.add.container(levelsX, 1546).setDepth(62);
    const levelsBg = this.add.image(0, 0, 'art_btn_chunky_daily').setDisplaySize(436, 138);
    levelsContainer.add(levelsBg);
    const levelsIcon = this.add.text(isRtl ? 142 : -142, -6, '🗺️', { fontSize: '46px' }).setOrigin(0.5);
    const levelsLabel = this.add
      .text(isRtl ? -24 : 24, -8, `${t('levelsMap', lang)} (30)`, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '34px',
        fontStyle: '800',
        color: PALETTE.navyDeepHex,
        rtl: isRtl,
      })
      .setOrigin(0.5);
    levelsContainer.add([levelsIcon, levelsLabel]);
    levelsContainer.setSize(436, 130);
    levelsContainer.setInteractive({ useHandCursor: true });
    this.wireJuicyButton(levelsContainer, () => {
      if (this.activeModalOpen || this.transitioning) return;
      this.activeModalOpen = true;
      openLevelsOverlay(this, {
        onClose: () => {
          this.activeModalOpen = false;
        },
        onSelectLevel: (levelNumber) => {
          this.activeModalOpen = false;
          this.transitionToGame('level', levelNumber);
        },
      });
    });

    const dailyContainer = this.add.container(dailyX, 1546).setDepth(62);
    const dailyBg = this.add.image(0, 0, 'art_btn_chunky_daily').setDisplaySize(436, 138);
    dailyContainer.add(dailyBg);

    const dailyIcon = this.add
      .image(isRtl ? 142 : -142, -6, 'art_icon_color_daily')
      .setDisplaySize(56, 56);
    dailyContainer.add(dailyIcon);

    const dailyLabel = this.add
      .text(isRtl ? -24 : 24, -8, t('dailyChallenge', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '32px',
        fontStyle: '800',
        color: PALETTE.navyDeepHex,
        rtl: isRtl,
      })
      .setOrigin(0.5);
    dailyContainer.add(dailyLabel);

    // Notification badge when today's offline Daily Reward is ready to claim!
    if (!saveManager.get().dailyRewardClaimed) {
      const badge = this.add
        .circle(isRtl ? -194 : 194, -48, 18, PALETTE.coral, 1)
        .setStrokeStyle(3.5, PALETTE.cream, 1);
      const badgeTxt = this.add
        .text(isRtl ? -194 : 194, -49, '!', {
          fontFamily: '"Lalezar", sans-serif',
          fontSize: '26px',
          color: PALETTE.creamHex,
        })
        .setOrigin(0.5);
      dailyContainer.add([badge, badgeTxt]);
    }

    dailyContainer.setSize(436, 130);
    dailyContainer.setInteractive({ useHandCursor: true });
    this.wireJuicyButton(dailyContainer, () => {
      if (this.activeModalOpen || this.transitioning) return;
      this.activeModalOpen = true;
      openDailyHubOverlay(this, {
        onClose: () => {
          this.activeModalOpen = false;
        },
        onPlayDaily: () => {
          this.activeModalOpen = false;
          this.transitionToGame('daily');
        },
        onCoinsChanged: () => {
          this.scene.restart();
        },
      });
    });

    // === ROW OF 4 CHUNKY 3D BUTTONS WITH COLORFUL ICONS ===
    const rowItems = [
      {
        iconKey: 'art_icon_color_album',
        caption: t('album', lang),
        onClick: () => {
          if (this.activeModalOpen) return;
          this.activeModalOpen = true;
          openAlbumOverlay(this, {
            onClose: () => {
              this.activeModalOpen = false;
            },
          });
        },
      },
      {
        iconKey: 'art_icon_color_shop',
        caption: t('shop', lang),
        onClick: () => {
          if (this.activeModalOpen) return;
          this.activeModalOpen = true;
          openShopOverlay(this, {
            onClose: () => {
              this.activeModalOpen = false;
            },
            onSkinChanged: () => {
              // Refresh coin display on main menu when a skin is purchased
              this.scene.restart();
            },
          });
        },
      },
      {
        iconKey: 'art_icon_color_achievements',
        caption: t('achievements', lang),
        onClick: () => {
          if (this.activeModalOpen) return;
          this.activeModalOpen = true;
          openAchievementsOverlay(this, {
            onClose: () => {
              this.activeModalOpen = false;
            },
          });
        },
      },
      {
        iconKey: 'art_icon_color_settings',
        caption: t('settings', lang),
        onClick: () => {
          if (this.activeModalOpen) return;
          this.activeModalOpen = true;
          openSettingsOverlay(this, {
            onClose: () => {
              this.activeModalOpen = false;
            },
            onLanguageChanged: () => this.scene.restart(),
            onResetConfirmed: () => this.scene.restart(),
          });
        },
      },
    ];

    const orderedRow = isRtl ? [...rowItems].reverse() : rowItems;
    const colXs = [180, 420, 660, 900];
    const iconRowY = 1742;
    const iconContainers: Phaser.GameObjects.Container[] = [];

    orderedRow.forEach((item, idx) => {
      const c = this.add.container(colXs[idx], iconRowY).setDepth(62);
      const bg = this.add.image(0, 0, 'art_btn_chunky_icon').setDisplaySize(166, 166);
      const ic = this.add.image(0, -8, item.iconKey).setDisplaySize(90, 90);
      const lbl = this.add
        .text(0, 102, item.caption, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '28px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          stroke: '#0E1729',
          strokeThickness: 6,
          rtl: isRtl,
        })
        .setOrigin(0.5);
      c.add([bg, ic, lbl]);
      c.setSize(166, 166);
      c.setInteractive({ useHandCursor: true });
      this.wireJuicyButton(c, item.onClick);
      iconContainers.push(c);
    });

    // Staggered bounce-in + idle pulse on brass Play button
    if (!reducedMotion) {
      const queue = [playContainer, levelsContainer, dailyContainer, ...iconContainers];
      queue.forEach((btn, idx) => {
        btn.setScale(0);
        this.tweens.add({
          targets: btn,
          scaleX: 1,
          scaleY: 1,
          delay: 240 + idx * 75,
          duration: 380,
          ease: 'Back.easeOut',
        });
      });

      this.time.delayedCall(920, () => {
        if (!playContainer.active) return;
        this.tweens.add({
          targets: playContainer,
          scaleX: 1.035,
          scaleY: 1.035,
          duration: 900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: playGlow,
          alpha: 0.42,
          scaleX: 1.08,
          scaleY: 1.12,
          duration: 900,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      });
    }
  }

  private wireJuicyButton(btn: Phaser.GameObjects.Container, onClick: () => void): void {
    btn.on('pointerover', () => {
      if (saveManager.get().settings.reducedMotion) return;
      this.tweens.add({
        targets: btn,
        scaleX: 1.05,
        scaleY: 1.05,
        duration: 90,
        ease: 'Quad.easeOut',
      });
    });
    btn.on('pointerout', () => {
      this.tweens.add({
        targets: btn,
        scaleX: 1,
        scaleY: 1,
        duration: 100,
        ease: 'Quad.easeOut',
      });
    });
    btn.on('pointerdown', () => {
      soundFX.click();
      this.spawnSparkleBurst(btn.x, btn.y, 10);
      this.tweens.add({
        targets: btn,
        scaleX: 1.08,
        scaleY: 0.88,
        duration: 75,
        yoyo: true,
        ease: 'Quad.easeInOut',
        onComplete: () => onClick(),
      });
    });
  }

  private openHeroDoorsAndCelebrate(reducedMotion: boolean): void {
    soundFX.bellDing();
    soundFX.doorSlide(true);

    const duration = reducedMotion ? 120 : 620;

    this.tweens.add({
      targets: [this.heroLeftDoor, this.heroRightDoor],
      scaleX: 0.08,
      duration,
      ease: 'Cubic.easeInOut',
    });

    // Warm golden reveal flash
    this.heroDoorFlash.setAlpha(0.55);
    this.tweens.add({
      targets: this.heroDoorFlash,
      alpha: 0,
      duration: 540,
      ease: 'Quad.easeOut',
    });

    // Celebratory sparkles & bursting gold coins flying to the coin gauge!
    if (!reducedMotion) {
      this.spawnSparkleBurst(540, 740, 18);
      this.spawnCoinBurst(540, 820, 7);
    }
  }

  private spawnSparkleBurst(x: number, y: number, count: number): void {
    const colors = [PALETTE.gold, PALETTE.cream, PALETTE.coral, PALETTE.teal];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 110 + Math.random() * 220;
      const g = this.add.graphics().setDepth(75);
      const size = 6 + Math.random() * 9;
      const color = colors[i % colors.length];
      g.fillStyle(color, 1);
      // 4-point star sparkle
      g.fillTriangle(0, -size, size * 0.32, 0, -size * 0.32, 0);
      g.fillTriangle(0, size, size * 0.32, 0, -size * 0.32, 0);
      g.fillTriangle(-size, 0, 0, size * 0.32, 0, -size * 0.32);
      g.fillTriangle(size, 0, 0, size * 0.32, 0, -size * 0.32);
      g.setPosition(x, y);

      this.sparkles.push({
        gfx: g,
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.45,
        size,
        color,
      });
    }
  }

  private spawnCoinBurst(originX: number, originY: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const coin = this.add
        .image(originX, originY, 'art_coin_gold')
        .setDisplaySize(46, 46)
        .setDepth(76);

      const spreadX = originX + (i - (count - 1) / 2) * 58 + (Math.random() - 0.5) * 24;
      const peakY = originY - 120 - Math.random() * 90;

      // Pop out and arc upward, then fly into the coin gauge!
      this.tweens.add({
        targets: coin,
        x: spreadX,
        y: peakY,
        scaleX: 1.15,
        scaleY: 1.15,
        duration: 380 + i * 35,
        ease: 'Back.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: coin,
            x: this.coinGaugePos.x,
            y: this.coinGaugePos.y,
            scaleX: 0.45,
            scaleY: 0.45,
            alpha: 0.85,
            duration: 520 + i * 45,
            ease: 'Cubic.easeIn',
            onComplete: () => {
              this.spawnSparkleBurst(this.coinGaugePos.x, this.coinGaugePos.y, 4);
              coin.destroy();
            },
          });
        },
      });
    }
  }

  private transitionToGame(mode: 'standard' | 'daily' | 'level', levelNumber?: number): void {
    this.transitioning = true;
    soundFX.doorSlide(false);

    // Smooth hero elevator door close transition before entering gameplay
    this.tweens.add({
      targets: [this.heroLeftDoor, this.heroRightDoor],
      scaleX: 1,
      duration: 320,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        this.cameras.main.fadeOut(220, 20, 30, 48);
        this.time.delayedCall(220, () => {
          this.scene.start('GameScene', { mode, levelNumber });
        });
      },
    });
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;

    // 1. Update living Cozy Cafe room + Jungle Room props
    this.cafeRoom.update(dt);
    this.junglePlant.setRotation(Math.sin(this.elapsed * 1.55) * 0.036);
    this.jungleLamp.setRotation(Math.sin(this.elapsed * 1.1 + 0.8) * 0.045);

    // 2. Parallax clouds & gentle rotating sunbeams
    this.sunRays.rotation += dt * 0.04;
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > LAYOUT.width + 160) c.x = -160;
      c.gfx.setPosition(c.x, c.y);
    }

    // 3. Ambient gentle sparkles around the big 3D brass Play button & logo
    if (Math.random() < dt * 4.5 && !saveManager.get().settings.reducedMotion) {
      const rx = 540 + (Math.random() - 0.5) * 520;
      const ry = 1344 + (Math.random() - 0.5) * 140;
      this.spawnSparkleBurst(rx, ry, 1);
    }

    // 4. Update sparkle particles
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.gfx.destroy();
        this.sparkles.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 120 * dt;
      const tNorm = s.life / s.maxLife;
      s.gfx.setPosition(s.x, s.y);
      s.gfx.setAlpha(1 - tNorm);
      s.gfx.setScale(1 - tNorm * 0.5);
      s.gfx.rotation += dt * 3.2;
    }
  }
}
