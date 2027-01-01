import Phaser from 'phaser';
import {
  BALANCE,
  FUNNY_BUBBLES,
  LAYOUT,
  LEVELS,
  PALETTE,
  PASSENGER_VISUALS,
  POWER_UPS,
  RUN_UPGRADES,
  UNLOCKABLE_FLOORS,
  floorIndexToY,
  getUnlockedFloorCount,
  yToNearestFloorIndex,
  type BossType,
  type LevelDef,
  type PassengerType,
  type PowerUpId,
  type RandomEventType,
  type RunUpgradeId,
  type UnlockableFloorId,
} from '../config/gameConfig';
import { ElevatorSim, type Passenger } from '../core/ElevatorSim';
import { BuildingRenderer } from '../game/BuildingRenderer';
import { RoomManager } from '../game/RoomManager';
import { passengerV2TextureKey } from '../game/AssetLoader';
import { createKenneyButton, createModalCard } from '../game/UIComponents';
import { openSettingsOverlay } from '../game/SettingsOverlay';
import { soundFX } from '../game/SoundFX';
import { saveManager } from '../state/saveManager';
import { formatNumber, t } from '../i18n/translations';
import { generateRunId, profileApi } from '../services/profileApi';

type TutorialStep = 'move' | 'board' | 'deliver' | 'patience' | null;

interface PassengerVisual {
  passengerId: number;
  container: Phaser.GameObjects.Container;
  shadow: Phaser.GameObjects.Ellipse;
  sprite: Phaser.GameObjects.Sprite;
  badgeBg: Phaser.GameObjects.Graphics;
  badgeText: Phaser.GameObjects.Text;
  propBadgeText: Phaser.GameObjects.Text | null;
  patienceBg: Phaser.GameObjects.Graphics;
  patienceFill: Phaser.GameObjects.Graphics;
  inCab: boolean;
  wasUrgent: boolean;
}

interface FloorButtonVisual {
  floor: number;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}

interface PowerUpButtonVisual {
  id: PowerUpId;
  container: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
}

function createDailyRng(): () => number {
  const now = new Date();
  const seedStr = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let tVal = Math.imul(state ^ (state >>> 15), 1 | state);
    tVal ^= tVal + Math.imul(tVal ^ (tVal >>> 7), 61 | tVal);
    return ((tVal ^ (tVal >>> 14)) >>> 0) / 4294967296;
  };
}

export class GameScene extends Phaser.Scene {
  private sim!: ElevatorSim;
  private building!: BuildingRenderer;
  private rooms!: RoomManager;
  private mode: 'standard' | 'daily' = 'standard';

  private passengerVisuals = new Map<number, PassengerVisual>();
  private floorPassengerLayer!: Phaser.GameObjects.Container;
  private fxLayer!: Phaser.GameObjects.Container;

  // Stage 3 Random Event visual layers
  private powerCutOverlay!: Phaser.GameObjects.Graphics;
  private partyFloorOverlay!: Phaser.GameObjects.Graphics;
  private eventBanner!: Phaser.GameObjects.Container;
  private eventBannerBg!: Phaser.GameObjects.Graphics;
  private eventBannerText!: Phaser.GameObjects.Text;
  private introQueue: PassengerType[] = [];

  // Stage 4A Unlockable floors & Interactive Tutorial
  private activeUnlockedFloors: UnlockableFloorId[] = [];
  private newlyUnlockedThisRun: UnlockableFloorId[] = [];
  private tutorialStep: TutorialStep = null;
  private tutorialBoardTimer = 0;
  private tutorialContainer: Phaser.GameObjects.Container | null = null;
  private tutorialHighlightGfx: Phaser.GameObjects.Graphics | null = null;
  private tutorialArrowText: Phaser.GameObjects.Text | null = null;
  private tutorialBodyText: Phaser.GameObjects.Text | null = null;
  private tutorialStepBadgeText: Phaser.GameObjects.Text | null = null;
  private tutorialStartBtn: Phaser.GameObjects.Container | null = null;
  private tutorialPulseTime = 0;
  private runMaxCombo = 0;

  // Step 2 Fun Upgrades: Power-ups, combo fire, funny speech bubbles
  private powerUpButtons: PowerUpButtonVisual[] = [];
  private speechBubbleTimer = 3.5;
  private comboFireTimer = 0;

  // Step 3 Levels Mode & Boss visuals
  private levelDef?: LevelDef;
  private levelGoalText: Phaser.GameObjects.Text | null = null;
  private runawaySheepText: Phaser.GameObjects.Text | null = null;
  private runPowerUpsUsed = 0;

  // HUD elements
  private coinsText!: Phaser.GameObjects.Text;
  private coinGaugeIconPos = { x: 740, y: 70 };
  private comboContainer!: Phaser.GameObjects.Container;
  private comboText!: Phaser.GameObjects.Text;
  private comboBarFill!: Phaser.GameObjects.Graphics;
  private strikeIcons: Phaser.GameObjects.Arc[] = [];
  private strikeCrosses: Phaser.GameObjects.Text[] = [];
  private floorButtons: FloorButtonVisual[] = [];
  private displayedCoins = 0;

  // Pointer drag state
  private pointerDownY = 0;
  private lastPointerY = 0;
  private pointerActive = false;
  private dragMoved = false;

  // Overlays
  private overlayObjects: Phaser.GameObjects.GameObject[] = [];
  private modalOpen = false;
  private runId = '';
  private runStartMs = 0;

  constructor() {
    super('GameScene');
  }

  public init(data?: { mode?: 'standard' | 'daily' | 'level'; levelNumber?: number }): void {
    this.runId = generateRunId();
    this.runStartMs = Date.now();
    this.mode = (data?.mode === 'level' ? 'standard' : data?.mode) ?? 'standard';
    if (data?.mode === 'level' && data.levelNumber) {
      this.levelDef = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, data.levelNumber - 1))];
    } else {
      this.levelDef = undefined;
    }
  }

  private resolveActiveUnlockedFloors(): UnlockableFloorId[] {
    const unlocked = new Set<UnlockableFloorId>(saveManager.get().unlockedFloors);
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const preview = params.get('floor_preview');
      if (preview) {
        const validIds = new Set<string>(UNLOCKABLE_FLOORS.map((f) => f.id));
        for (const id of preview.split(',')) {
          const trimmed = id.trim();
          if (validIds.has(trimmed)) {
            unlocked.add(trimmed as UnlockableFloorId);
          }
        }
      }
    }
    return [...unlocked];
  }

  private shouldStartTutorial(): boolean {
    if (this.levelDef) return false;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const forced = params.get('tutorial');
      if (forced === '1') return true;
      if (forced === '0') return false;
    }
    return this.mode === 'standard' && !saveManager.get().tutorialCompleted;
  }

  public create(): void {
    this.passengerVisuals.clear();
    this.overlayObjects = [];
    this.floorButtons = [];
    this.powerUpButtons = [];
    this.introQueue = [];
    this.newlyUnlockedThisRun = [];
    this.modalOpen = false;
    this.displayedCoins = 0;
    this.tutorialStep = null;
    this.tutorialBoardTimer = 0;
    this.tutorialContainer = null;
    this.tutorialHighlightGfx = null;
    this.tutorialArrowText = null;
    this.tutorialBodyText = null;
    this.tutorialStepBadgeText = null;
    this.tutorialStartBtn = null;
    this.tutorialPulseTime = 0;
    this.runMaxCombo = 0;
    this.speechBubbleTimer = 3.5;
    this.comboFireTimer = 0;
    this.levelGoalText = null;
    this.runawaySheepText = null;
    this.runPowerUpsUsed = 0;
    soundFX.syncMusicWithSettings();

    const runTutorial = this.shouldStartTutorial();
    this.activeUnlockedFloors = this.resolveActiveUnlockedFloors();

    const rng = this.mode === 'daily' ? createDailyRng() : Math.random;
    const save = saveManager.get();
    let activeFloorCount = this.levelDef
      ? this.levelDef.floorCount
      : runTutorial
        ? BALANCE.startFloors
        : getUnlockedFloorCount(save.lifetimeScore);
    if (typeof window !== 'undefined') {
      const fParam = Number(new URLSearchParams(window.location.search).get('floors'));
      if (Number.isFinite(fParam) && fParam >= BALANCE.startFloors && fParam <= BALANCE.maxFloors) {
        activeFloorCount = Math.floor(fParam);
      }
    }

    this.sim = new ElevatorSim({
      floorCount: activeFloorCount,
      rng,
      autoSpawn: true,
      autoEvents: true,
      tutorialMode: runTutorial,
      seenTypes: save.seenPassengers,
      levelDef: this.levelDef,
      lifetimeScore: save.lifetimeScore,
    });

    if (runTutorial) {
      // Single clear tutorial passenger on Floor 2 going to Floor 5
      this.sim.spawnPassenger({ type: 'resident', originFloor: 1, destFloor: 4, side: 'left' });
    } else {
      // Spawn 3 initial passengers across different floors so the building is immediately lively
      const topIdx = this.sim.floorCount - 1;
      this.sim.spawnPassenger({ type: 'resident', originFloor: 1, destFloor: Math.min(topIdx, 4), side: 'left' });
      this.sim.spawnPassenger({ type: 'resident', originFloor: 2, destFloor: 0, side: 'right' });
      this.sim.spawnPassenger({ type: 'resident', originFloor: Math.min(topIdx, 4), destFloor: 1, side: 'left' });
    }

    // Building structure + all 10 unique illustrated SVG rooms (plus unlocked special floors)
    this.building = new BuildingRenderer(this, this.sim.floorCount);
    this.rooms = new RoomManager(this, this.sim.floorCount, this.activeUnlockedFloors);

    this.floorPassengerLayer = this.add.container(0, 0).setDepth(22);
    this.fxLayer = this.add.container(0, 0).setDepth(80);

    // Random Event FX layers
    this.partyFloorOverlay = this.add.graphics().setDepth(23);
    this.powerCutOverlay = this.add.graphics().setDepth(75).setScrollFactor(0);
    this.createEventBanner();

    // Sync initial spawned passengers to visuals
    this.sim.drainEvents();
    for (const p of this.sim.passengers) {
      this.createPassengerVisual(p);
    }

    this.createHUD();
    this.createPowerUpBar();
    this.createBottomControlBar();
    this.setupControls();

    if (runTutorial) {
      this.startInteractiveTutorial();
    }
  }

  private createEventBanner(): void {
    this.eventBanner = this.add.container(540, 212).setDepth(98).setScrollFactor(0).setVisible(false);
    this.eventBannerBg = this.add.graphics();
    this.eventBannerText = this.add
      .text(0, -2, '', {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '34px',
        fontStyle: '800',
        color: PALETTE.creamHex,
        stroke: '#141E30',
        strokeThickness: 6,
        rtl: saveManager.get().settings.language === 'ar',
      })
      .setOrigin(0.5);
    this.eventBanner.add([this.eventBannerBg, this.eventBannerText]);
  }

  private createHUD(): void {
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';

    // Solid opaque Navy-and-Brass Top HUD Bar (works identically in Canvas 2D & WebGL!)
    const hudBg = this.add.graphics().setDepth(90).setScrollFactor(0);
    hudBg.fillStyle(0x1f304d, 1);
    hudBg.fillRect(0, 0, LAYOUT.width, LAYOUT.hudHeight);
    hudBg.fillGradientStyle(0x283b5c, 0x283b5c, 0x162238, 0x162238, 1);
    hudBg.fillRect(0, 0, LAYOUT.width, LAYOUT.hudHeight);

    // Heavy 3D brass bottom trim beam
    hudBg.fillGradientStyle(0xffe699, 0xffe699, 0xb87614, 0xb87614, 1);
    hudBg.fillRect(0, LAYOUT.hudHeight - 10, LAYOUT.width, 10);
    hudBg.lineStyle(3, PALETTE.navyDeep, 1);
    hudBg.lineBetween(0, LAYOUT.hudHeight - 10, LAYOUT.width, LAYOUT.hudHeight - 10);

    // Corner rivets
    for (const rx of [26, LAYOUT.width - 26]) {
      hudBg.fillStyle(PALETTE.gold, 1);
      hudBg.fillCircle(rx, 24, 5);
      hudBg.lineStyle(2, PALETTE.navyDeep, 1);
      hudBg.strokeCircle(rx, 24, 5);
    }

    // Brass-rimmed dark enamel Coins gauge (matching Main Menu gauges!)
    const coinsX = isRtl ? 860 : 220;
    const coinsGauge = this.add.graphics().setDepth(91).setScrollFactor(0);
    coinsGauge.fillStyle(0x111a2b, 1);
    coinsGauge.fillRoundedRect(coinsX - 168, 26, 336, 82, 24);
    coinsGauge.lineStyle(4.5, PALETTE.gold, 1);
    coinsGauge.strokeRoundedRect(coinsX - 168, 26, 336, 82, 24);

    const coinIconX = coinsX - 118;
    this.coinGaugeIconPos = { x: coinIconX, y: 67 };
    this.add
      .image(coinIconX, 67, 'art_coin_gold')
      .setDisplaySize(54, 54)
      .setDepth(92)
      .setScrollFactor(0);

    this.coinsText = this.add
      .text(coinsX + 26, 69, '0', {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '54px',
        color: '#FFE68F',
        stroke: '#0B1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(92)
      .setScrollFactor(0);

    // 3 Brass-rimmed Strike medallions (center)
    const strikesCenterX = 540;
    this.strikeIcons = [];
    this.strikeCrosses = [];
    for (let i = 0; i < BALANCE.maxStrikes; i++) {
      const sx = strikesCenterX + (i - 1) * 76;
      const circle = this.add
        .circle(sx, 62, 29, PALETTE.teal, 1)
        .setStrokeStyle(5, PALETTE.gold, 1)
        .setDepth(92)
        .setScrollFactor(0);
      const cross = this.add
        .text(sx, 62, '✓', {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '30px',
          fontStyle: '800',
          color: PALETTE.creamHex,
        })
        .setOrigin(0.5)
        .setDepth(93)
        .setScrollFactor(0);
      this.strikeIcons.push(circle);
      this.strikeCrosses.push(cross);
    }

    // Combo badge (Lalezar numeral + countdown bar)
    this.comboContainer = this.add.container(strikesCenterX, 114).setDepth(94).setScrollFactor(0).setVisible(false);
    const comboBg = this.add.graphics();
    comboBg.fillStyle(PALETTE.coral, 1);
    comboBg.fillRoundedRect(-96, -21, 192, 42, 16);
    comboBg.lineStyle(3.5, PALETTE.gold, 1);
    comboBg.strokeRoundedRect(-96, -21, 192, 42, 16);
    this.comboBarFill = this.add.graphics();
    this.comboText = this.add
      .text(0, -3, 'x2', {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '32px',
        color: PALETTE.creamHex,
        stroke: '#182338',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    this.comboContainer.add([comboBg, this.comboBarFill, this.comboText]);

    // Chunky 3D Brass-Rimmed Pause Button (matching Main Menu 3D icon buttons!)
    const pauseX = isRtl ? 96 : 984;
    const pauseBtn = this.createChunky3DButton(pauseX, 68, 102, '❚❚', false, () => {
      if (!this.modalOpen && !this.sim.isGameOver) {
        this.openPauseMenu();
      }
    });
    pauseBtn.setDepth(95).setScrollFactor(0);

    if (this.levelDef) {
      this.levelGoalText = this.add
        .text(
          isRtl ? 276 : 804,
          68,
          `L${this.levelDef.level} 🎯 0/${this.levelDef.targetDeliveries} ⏱ ${this.levelDef.timeLimitSec}s`,
          {
            fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
            fontSize: '30px',
            color: '#FFE68F',
            stroke: '#101829',
            strokeThickness: 6,
          },
        )
        .setOrigin(0.5)
        .setDepth(92)
        .setScrollFactor(0);
    } else if (this.mode === 'daily') {
      this.add
        .text(isRtl ? 260 : 820, 68, t('dailySeedLabel', lang), {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '26px',
          fontStyle: '800',
          color: PALETTE.goldHex,
          rtl: isRtl,
        })
        .setOrigin(0.5)
        .setDepth(92)
        .setScrollFactor(0);
    }

    this.runawaySheepText = this.add
      .text(LAYOUT.shaftCenterX + 120, 0, '🐑💨', { fontSize: '58px' })
      .setOrigin(0.5)
      .setDepth(86)
      .setVisible(false);
  }

  private createChunky3DButton(
    x: number,
    y: number,
    size: number,
    labelText: string,
    useLalezar: boolean,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(x, y);
    const bg = this.add.image(0, 0, 'art_btn_chunky_icon').setDisplaySize(size, size);
    const lbl = this.add
      .text(0, -5, labelText, {
        fontFamily: useLalezar
          ? '"Lalezar", "Baloo Bhaijaan 2", sans-serif'
          : '"Baloo Bhaijaan 2", sans-serif',
        fontSize: useLalezar ? `${Math.round(size * 0.52)}px` : `${Math.round(size * 0.36)}px`,
        fontStyle: '800',
        color: PALETTE.creamHex,
        stroke: '#141E30',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    c.add([bg, lbl]);
    c.setSize(size, size);
    c.setInteractive({ useHandCursor: true });

    c.on('pointerdown', () => {
      soundFX.click();
      this.tweens.add({
        targets: c,
        scaleX: 1.08,
        scaleY: 0.88,
        duration: 70,
        yoyo: true,
        ease: 'Quad.easeInOut',
        onComplete: () => onClick(),
      });
    });

    return c;
  }

  private createPowerUpBar(): void {
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';
    const order: PowerUpId[] = ['turbo_motor', 'calm_music', 'bigger_cabin', 'remove_strike'];
    const ordered = isRtl ? [...order].reverse() : order;
    const btnW = 240;
    const btnH = 44;
    const gap = 14;
    const totalW = ordered.length * btnW + (ordered.length - 1) * gap;
    const startX = 540 - totalW / 2 + btnW / 2;
    const barY = 158;

    ordered.forEach((id, idx) => {
      const def = POWER_UPS[id];
      const bx = startX + idx * (btnW + gap);
      const container = this.add.container(bx, barY).setDepth(95).setScrollFactor(0);
      const bg = this.add.graphics();
      const label = this.add
        .text(0, -1, `${def.icon} ${isRtl ? def.nameAr : def.nameEn} (${def.cost})`, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '22px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          stroke: '#101829',
          strokeThickness: 4,
          rtl: isRtl,
        })
        .setOrigin(0.5);

      container.add([bg, label]);
      container.setSize(btnW, btnH);
      container.setInteractive({ useHandCursor: true });

      container.on('pointerdown', () => {
        if (this.modalOpen || this.sim.isGameOver || this.sim.tutorialMode) return;
        const ok = this.sim.buyPowerUp(id);
        if (ok) {
          soundFX.achievementFanfare();
          this.tweens.add({
            targets: container,
            scaleX: 1.1,
            scaleY: 0.88,
            duration: 80,
            yoyo: true,
          });
        } else {
          soundFX.click();
        }
      });

      this.powerUpButtons.push({ id, container, bg, label });
    });
  }

  private createBottomControlBar(): void {
    // Solid opaque Navy-and-Brass Bottom Floor Console Strip
    const barTop = LAYOUT.groundY;
    const barGfx = this.add.graphics().setDepth(90).setScrollFactor(0);
    barGfx.fillStyle(0x1f304d, 1);
    barGfx.fillRect(0, barTop, LAYOUT.width, LAYOUT.height - barTop);
    barGfx.fillGradientStyle(0x283b5c, 0x283b5c, 0x162238, 0x162238, 1);
    barGfx.fillRect(0, barTop, LAYOUT.width, LAYOUT.height - barTop);
    barGfx.fillStyle(PALETTE.gold, 1);
    barGfx.fillRect(0, barTop, LAYOUT.width, 9);
    barGfx.fillGradientStyle(0xffe699, 0xffe699, 0xb87614, 0xb87614, 1);
    barGfx.fillRect(0, barTop, LAYOUT.width, 9);

    const count = this.sim.floorCount;
    const twoRows = count > 6;
    const perRow = twoRows ? Math.ceil(count / 2) : count;
    const btnSize = twoRows ? 56 : count === 6 ? 96 : 108;
    const fontSize = twoRows ? '32px' : count === 6 ? '48px' : '54px';
    const spacing = twoRows ? Math.min(168, Math.floor(960 / perRow)) : count === 6 ? 158 : 184;

    for (let f = 0; f < count; f++) {
      const row = twoRows ? Math.floor(f / perRow) : 0;
      const col = twoRows ? f % perRow : f;
      const colsInThisRow = twoRows && row === 1 ? count - perRow : perRow;
      const startX = 540 - ((colsInThisRow - 1) * spacing) / 2;
      const bx = startX + col * spacing;
      const by = twoRows ? (row === 0 ? 1833 : 1891) : 1860;

      const c = this.add.container(bx, by).setDepth(92).setScrollFactor(0);
      const bg = this.add.image(0, 0, 'art_btn_chunky_icon').setDisplaySize(btnSize, btnSize);
      const label = this.add
        .text(0, twoRows ? -2 : -4, `${f + 1}`, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize,
          color: PALETTE.creamHex,
          stroke: '#141E30',
          strokeThickness: twoRows ? 5 : 7,
        })
        .setOrigin(0.5);
      c.add([bg, label]);
      c.setSize(btnSize, btnSize);
      c.setInteractive({ useHandCursor: true });

      c.on('pointerdown', () => {
        if (this.modalOpen || this.sim.isGameOver) return;
        soundFX.click();
        this.tweens.add({
          targets: c,
          scaleX: 1.1,
          scaleY: 0.86,
          duration: 70,
          yoyo: true,
          ease: 'Quad.easeInOut',
        });
        this.sim.setTargetFloor(f);
      });

      this.floorButtons.push({ floor: f, container: c, bg, label });
    }

    (window as unknown as { __SCENE_READY__?: string }).__SCENE_READY__ = 'GameScene';
    (window as unknown as { __GAME_STATE__?: () => Record<string, unknown> }).__GAME_STATE__ = () => ({
      floorCount: this.sim.floorCount,
      currentFloor: this.sim.currentFloor,
      targetFloor: this.sim.targetFloor,
      forcedStopFloor: this.sim.forcedStopFloor,
      doorState: this.sim.doorState,
      aboardCount: this.sim.getAboardPassengers().length,
      waitingCount: this.sim.passengers.filter((p) => p.state === 'waiting').length,
      score: this.sim.score,
      deliveredCount: this.sim.deliveredCount,
      strikes: this.sim.strikes,
      combo: this.sim.combo,
      levelTimeRemaining: this.sim.levelTimeRemaining,
      cameraScrollY: this.cameras.main.scrollY,
      isPaused: this.sim.isPaused,
      isGameOver: this.sim.isGameOver,
      tutorialStep: this.tutorialStep,
      unlockedFloors: [...this.activeUnlockedFloors],
    });
  }

  private setupControls(): void {
    this.input.on(
      'pointerdown',
      (pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
        if (this.modalOpen || this.sim.isGameOver) return;
        if (currentlyOver && currentlyOver.length > 0) return;
        if (pointer.y < LAYOUT.hudHeight || pointer.y > LAYOUT.groundY + 10) return;
        this.pointerActive = true;
        this.dragMoved = false;
        this.pointerDownY = pointer.y;
        this.lastPointerY = pointer.y;
      },
    );

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.pointerActive || this.modalOpen || this.sim.isGameOver) return;
      const totalDy = Math.abs(pointer.y - this.pointerDownY);
      if (!this.dragMoved && totalDy > BALANCE.dragDeadzonePx) {
        this.dragMoved = true;
        this.sim.beginDrag(this.sim.elevatorY);
      }
      if (this.dragMoved) {
        const dy = pointer.y - this.lastPointerY;
        this.sim.updateDragDelta(dy);
      }
      this.lastPointerY = pointer.y;
    });

    const handleRelease = (pointer: Phaser.Input.Pointer) => {
      if (!this.pointerActive) return;
      this.pointerActive = false;
      if (this.dragMoved) {
        this.sim.endDrag();
      } else if (!this.modalOpen && !this.sim.isGameOver) {
        const worldY = pointer.y + this.cameras.main.scrollY;
        const tappedFloor = yToNearestFloorIndex(worldY + LAYOUT.floorHeight * 0.45, this.sim.floorCount);
        this.sim.setTargetFloor(tappedFloor);
        this.flashFloorTap(tappedFloor);
      }
      this.dragMoved = false;
    };

    this.input.on('pointerup', handleRelease);
    this.input.on('pointerupoutside', handleRelease);

    const kb = this.input.keyboard;
    if (kb) {
      kb.on('keydown-UP', () => {
        if (!this.modalOpen && !this.sim.isGameOver) this.sim.moveFloorDelta(1);
      });
      kb.on('keydown-DOWN', () => {
        if (!this.modalOpen && !this.sim.isGameOver) this.sim.moveFloorDelta(-1);
      });
      kb.on('keydown-ESC', () => {
        if (this.sim.isGameOver) return;
        if (this.modalOpen) {
          this.closeOverlays();
          this.sim.isPaused = false;
        } else {
          this.openPauseMenu();
        }
      });

      const digitKeys = [
        'ONE',
        'TWO',
        'THREE',
        'FOUR',
        'FIVE',
        'SIX',
        'SEVEN',
        'EIGHT',
        'NINE',
        'ZERO',
        'MINUS',
        'PLUS',
      ];
      digitKeys.forEach((keyName, idx) => {
        kb.on(`keydown-${keyName}`, () => {
          if (!this.modalOpen && !this.sim.isGameOver && idx < this.sim.floorCount) {
            this.sim.setTargetFloor(idx);
          }
        });
      });
    }
  }

  private flashFloorTap(floor: number): void {
    const floorBottom = floorIndexToY(floor, this.sim.floorCount);
    const rect = this.add
      .rectangle(
        LAYOUT.shaftCenterX,
        floorBottom - LAYOUT.floorHeight / 2,
        LAYOUT.buildingWidth - 24,
        LAYOUT.floorHeight - 20,
        PALETTE.gold,
        0.16,
      )
      .setDepth(19);
    this.tweens.add({
      targets: rect,
      alpha: 0,
      duration: 240,
      onComplete: () => rect.destroy(),
    });
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.sim.step(dt);
    this.rooms.update(dt);

    // Smooth vertical building scroll when building has > 5 floors (keeps floors readable on phones!)
    if (this.sim.floorCount > 5) {
      const minScrollY = -((this.sim.floorCount - 5) * LAYOUT.floorHeight);
      const desiredScrollY = Phaser.Math.Clamp(this.sim.elevatorY - 1020, minScrollY, 0);
      this.cameras.main.scrollY += (desiredScrollY - this.cameras.main.scrollY) * Math.min(1, dt * 7.5);
    } else {
      this.cameras.main.scrollY = 0;
    }

    const events = this.sim.drainEvents();
    for (const ev of events) {
      this.handleSimEvent(ev);
    }

    this.building.update(
      dt,
      this.sim.getDayProgress(),
      this.sim.elevatorY,
      this.sim.doorProgress,
      this.sim.cableSwing,
      this.sim.currentFloor,
      this.sim.targetFloor,
      this.sim.getUsedCapacity(),
      this.sim.maxCapacity,
    );

    this.syncPassengerVisuals();
    this.updateRandomEventVisuals();
    this.updateInteractiveTutorial(dt);
    this.updateJuice(dt);
    this.updateHUD();
  }

  private handleSimEvent(ev: ReturnType<ElevatorSim['drainEvents']>[number]): void {
    const reducedMotion = saveManager.get().settings.reducedMotion;
    const lang = saveManager.get().settings.language;

    switch (ev.type) {
      case 'elevator_arrived':
        soundFX.bellDing();
        this.building.triggerArrivalSquash(ev.impactSpeed, reducedMotion);
        if (!reducedMotion && this.sim.getAboardPassengers().some((p) => p.type === 'giant')) {
          this.cameras.main.shake(120, 0.004);
        }
        break;
      case 'doors_opening':
        soundFX.doorSlide(true);
        break;
      case 'doors_closing':
        soundFX.doorSlide(false);
        break;
      case 'passenger_spawned':
        this.createPassengerVisual(ev.passenger);
        if (ev.isNewType && ev.passenger.type !== 'resident') {
          saveManager.markPassengerSeen(ev.passenger.type);
          this.queuePassengerIntro(ev.passenger.type);
        }
        break;
      case 'passenger_boarded': {
        soundFX.boardPop();
        this.movePassengerToCab(ev.passenger);
        if (!this.sim.tutorialMode && Math.random() < 0.45) {
          this.spawnFunnySpeechBubble(ev.passenger);
        }
        const floorReact = this.rooms.getFloorReaction(ev.floor);
        if (floorReact) {
          this.spawnFloatingText(
            LAYOUT.shaftCenterX + (ev.passenger.side === 'left' ? -80 : 80),
            floorIndexToY(ev.floor, this.sim.floorCount) - 180,
            `${floorReact}!`,
            PALETTE.goldHex,
            42,
          );
        }
        break;
      }
      case 'passenger_delivered': {
        soundFX.coinDelivered(ev.combo);
        if (ev.combo > this.runMaxCombo) {
          this.runMaxCombo = ev.combo;
        }
        this.animatePassengerDelivery(
          ev.passenger,
          ev.floor,
          ev.coinsEarned,
          ev.fastBonus,
          ev.combo,
          ev.partyBonus,
        );
        const floorReact = this.rooms.getFloorReaction(ev.floor);
        if (floorReact) {
          this.spawnFloatingText(
            LAYOUT.shaftCenterX + (ev.passenger.side === 'left' ? -130 : 130),
            floorIndexToY(ev.floor, this.sim.floorCount) - 210,
            `${floorReact} ♥`,
            PALETTE.goldHex,
            44,
          );
        }
        // Check live floor unlocks from earned progress (never purchases)
        const liveTotal = saveManager.get().totalDelivered + this.sim.deliveredCount;
        const unlockedNow = saveManager.checkFloorUnlocks(liveTotal);
        if (unlockedNow.length > 0) {
          soundFX.achievementFanfare();
          for (const fid of unlockedNow) {
            if (!this.newlyUnlockedThisRun.includes(fid)) {
              this.newlyUnlockedThisRun.push(fid);
            }
            if (!this.activeUnlockedFloors.includes(fid)) {
              this.activeUnlockedFloors.push(fid);
            }
            this.showFloorUnlockedToast(fid);
          }
        }
        // Check live achievements
        const unlockedAch = saveManager.checkAchievements({
          totalDelivered: liveTotal,
          runScore: this.sim.score,
          runMaxCombo: this.runMaxCombo,
        });
        if (unlockedAch.length > 0) {
          soundFX.achievementFanfare();
        }
        break;
      }
      case 'passenger_angry_leave':
        soundFX.strikeAlarm(ev.strikes >= BALANCE.maxStrikes - 1);
        this.animatePassengerAngryLeave(ev.passenger);
        this.updateStrikesHUD(ev.strikes);
        if (!reducedMotion) {
          this.cameras.main.shake(240, 0.009);
        }
        if (saveManager.get().settings.vibration && typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(120);
        }
        break;
      case 'genie_cabin_locked': {
        soundFX.click();
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor, this.sim.floorCount) - LAYOUT.cabHeight - 28,
          lang === 'ar' ? '🪔 الجني يريد المصعد وحده!' : '🪔 Genie wants cabin alone!',
          PALETTE.tealHex,
          34,
        );
        break;
      }
      case 'egg_broken': {
        soundFX.strikeAlarm(false);
        if (!reducedMotion) this.cameras.main.shake(170, 0.006);
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor, this.sim.floorCount) - LAYOUT.cabHeight - 24,
          `🥚💥 -${ev.penalty}`,
          PALETTE.coralHex,
          40,
        );
        break;
      }
      case 'chef_cake_ruined': {
        soundFX.strikeAlarm(false);
        if (!reducedMotion) this.cameras.main.shake(190, 0.007);
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor, this.sim.floorCount) - LAYOUT.cabHeight - 24,
          lang === 'ar' ? `🎂💥 خربت الكيكة! -${ev.penalty}` : `🎂💥 Cake ruined! -${ev.penalty}`,
          PALETTE.coralHex,
          38,
        );
        break;
      }
      case 'balloon_kid_pressed_floor': {
        soundFX.click();
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          this.sim.elevatorY - LAYOUT.cabHeight - 36,
          lang === 'ar' ? `🎈 ضغط الطابق ${ev.floor + 1}!` : `🎈 Pressed Floor ${ev.floor + 1}!`,
          PALETTE.goldHex,
          38,
        );
        break;
      }
      case 'diver_wet_slide': {
        soundFX.doorSlide(true);
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor, this.sim.floorCount) - LAYOUT.cabHeight - 20,
          lang === 'ar' ? '🤿💦 زحلقة مائية!' : '🤿💦 Wet slide!',
          '#4CC9F0',
          34,
        );
        break;
      }
      case 'thief_stole': {
        soundFX.strikeAlarm(false);
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor) - 160,
          `💰 ${t('thiefStole', lang)}`,
          PALETTE.coralHex,
          38,
        );
        break;
      }
      case 'thief_blocked': {
        soundFX.click();
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor) - 160,
          `⭐ ${t('thiefStopped', lang)}`,
          PALETTE.tealHex,
          34,
        );
        break;
      }
      case 'event_warning': {
        soundFX.warningAlert();
        this.showEventBanner(ev.eventType, true, ev.partyFloor);
        break;
      }
      case 'event_started': {
        this.showEventBanner(ev.eventType, false, ev.partyFloor);
        break;
      }
      case 'event_ended': {
        this.eventBanner.setVisible(false);
        this.powerCutOverlay.clear();
        this.partyFloorOverlay.clear();
        break;
      }
      case 'capacity_full': {
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor) - LAYOUT.cabHeight - 40,
          t('capacityFull', lang),
          PALETTE.coralHex,
          36,
        );
        break;
      }
      case 'powerup_activated': {
        this.runPowerUpsUsed += 1;
        saveManager.recordDailyProgress({ powerups: 1 });
        const def = POWER_UPS[ev.id];
        this.updateStrikesHUD(this.sim.strikes);
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          this.sim.elevatorY - LAYOUT.cabHeight - 40,
          `${def.icon} ${lang === 'ar' ? def.nameAr : def.nameEn}!`,
          PALETTE.goldHex,
          46,
        );
        break;
      }
      case 'passenger_combo': {
        soundFX.achievementFanfare();
        if (ev.comboId === 'genie_vip') {
          this.spawnFloatingText(
            LAYOUT.shaftCenterX,
            floorIndexToY(ev.floor, this.sim.floorCount) - LAYOUT.cabHeight - 30,
            `🪔👑 ${t('comboGenieVip', lang)}`,
            PALETTE.goldHex,
            40,
          );
        } else {
          if (!reducedMotion) this.cameras.main.shake(260, 0.01);
          this.spawnFloatingText(
            LAYOUT.shaftCenterX,
            floorIndexToY(ev.floor, this.sim.floorCount) - LAYOUT.cabHeight - 30,
            `🧅💪 ${t('comboOnionGiant', lang)}`,
            PALETTE.coralHex,
            40,
          );
        }
        break;
      }
      case 'boss_started': {
        soundFX.warningAlert();
        this.showBossBanner(ev.boss);
        break;
      }
      case 'sheep_caught': {
        soundFX.achievementFanfare();
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor, this.sim.floorCount) - 160,
          t('sheepCaught', lang),
          PALETTE.goldHex,
          44,
        );
        break;
      }
      case 'upgrade_choice_ready': {
        this.openRunUpgradeModal(ev.choices, ev.milestone);
        break;
      }
      case 'level_complete': {
        soundFX.achievementFanfare();
        saveManager.recordLevelComplete(ev.level, ev.stars);
        saveManager.recordRun(ev.score, ev.delivered, {
          maxCombo: this.runMaxCombo,
          isDaily: false,
        });
        saveManager.recordDailyProgress({
          deliveries: ev.delivered,
          runScore: ev.score,
          maxCombo: this.runMaxCombo,
          runs: 1,
        });
        this.submitOnlineRunScore(ev.score, ev.delivered);
        this.time.delayedCall(450, () => {
          this.openLevelCompleteOverlay(ev.level, ev.stars, ev.score, ev.delivered);
        });
        break;
      }
      case 'game_over': {
        soundFX.gameOverJingle();
        const { isNewBest, newlyUnlockedFloors } = saveManager.recordRun(ev.score, ev.delivered, {
          maxCombo: this.runMaxCombo,
          isDaily: this.mode === 'daily',
        });
        saveManager.recordDailyProgress({
          deliveries: ev.delivered,
          runScore: ev.score,
          maxCombo: this.runMaxCombo,
          runs: 1,
        });
        this.submitOnlineRunScore(ev.score, ev.delivered);
        for (const fid of newlyUnlockedFloors) {
          if (!this.newlyUnlockedThisRun.includes(fid)) {
            this.newlyUnlockedThisRun.push(fid);
          }
        }
        this.time.delayedCall(550, () => {
          this.openGameOverOverlay(ev.score, ev.delivered, isNewBest, ev.reason);
        });
        break;
      }
    }
  }

  private submitOnlineRunScore(score: number, deliveries: number): void {
    if (!profileApi.isSignedIn() || !this.runId) return;
    const runId = this.runId;
    this.runId = ''; // Prevent duplicate client submissions for the same run
    const durationSec = Math.max(3, Math.round((Date.now() - this.runStartMs) / 1000));
    const totalStars = Object.values(saveManager.get().levelStars).reduce(
      (sum, v) => sum + (Number(v) || 0),
      0,
    );
    profileApi
      .submitScore({
        runId,
        score,
        deliveries,
        totalStars,
        durationSec,
        maxCombo: this.runMaxCombo,
      })
      .catch(() => {
        // Keep local save unaffected if offline or server rejects
      });
  }

  private getWaitingPosition(p: Passenger): { x: number; y: number } {
    const waitingSameSide = this.sim
      .getWaitingOnFloor(p.originFloor)
      .filter((item) => item.side === p.side);
    const slot = Math.max(0, waitingSameSide.findIndex((item) => item.id === p.id));
    const y = floorIndexToY(p.originFloor, this.sim.floorCount) - 16;
    const shaftHalf = LAYOUT.shaftWidth / 2;
    // Keep characters neatly near the elevator doorway so key room furniture stays clearly visible!
    const x =
      p.side === 'left'
        ? LAYOUT.shaftCenterX - shaftHalf - 72 - slot * 72
        : LAYOUT.shaftCenterX + shaftHalf + 72 + slot * 72;
    return { x, y };
  }

  private computeCabinSlotX(aboardList: Passenger[], target: Passenger): number {
    // 4 evenly spaced cabin slots (-72, -24, +24, +72); Giant occupies 2 adjacent slots cleanly!
    const slotCenters = [-72, -24, 24, 72];
    let cursor = 0;
    for (const item of aboardList) {
      const span = item.type === 'giant' ? 2 : 1;
      if (item.id === target.id) {
        if (span === 2) {
          const leftIdx = Math.min(cursor, 2);
          return (slotCenters[leftIdx] + slotCenters[leftIdx + 1]) / 2;
        }
        return slotCenters[Math.min(cursor, 3)];
      }
      cursor += span;
    }
    return 0;
  }

  private getFloorSpriteScale(type: PassengerType): number {
    // Kenney Toon HD (300x340 standard, 380x360 Giant) -> crisp, larger & readable on mobile
    return type === 'giant' ? 0.62 : 0.68;
  }

  private getCabSpriteScale(type: PassengerType): number {
    // Inside cab: Giant visibly fills 2 slots; standard riders fit 4 across with zero overlap
    return type === 'giant' ? 0.43 : 0.46;
  }

  private createPassengerVisual(p: Passenger): void {
    const pos = this.getWaitingPosition(p);
    const container = this.add.container(pos.x, pos.y);
    const def = PASSENGER_VISUALS[p.type];
    const baseScale = this.getFloorSpriteScale(p.type);

    // Soft dark ground shadow under character's feet (scaled wider for Giant)
    const shadow = this.add.ellipse(
      0,
      -2,
      p.type === 'giant' ? 124 : 82,
      20,
      PALETTE.navyDeep,
      0.32,
    );

    const sprite = this.add
      .sprite(0, 0, passengerV2TextureKey(p.type, 'idle'))
      .setOrigin(0.5, 1)
      .setScale(baseScale)
      .setFlipX(p.side === 'right');

    // Crisp speech-pill destination bubble with Lalezar numeral
    const badgeBg = this.add.graphics();
    badgeBg.fillStyle(PALETTE.cream, 1);
    badgeBg.fillTriangle(-10, -214, 10, -214, 0, -200);
    badgeBg.fillRoundedRect(-36, -270, 72, 58, 16);
    badgeBg.lineStyle(4.5, PALETTE.navy, 1);
    badgeBg.strokeRoundedRect(-36, -270, 72, 58, 16);
    badgeBg.fillStyle(p.type === 'vip' ? PALETTE.gold : PALETTE.gold, 1);
    badgeBg.fillCircle(0, -241, 21);
    badgeBg.lineStyle(3, PALETTE.navy, 1);
    badgeBg.strokeCircle(0, -241, 21);

    const badgeText = this.add
      .text(0, -241, `${p.destFloor + 1}`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '36px',
        color: PALETTE.navyDeepHex,
      })
      .setOrigin(0.5);

    // Compact badge indicator for special passengers (Giant 2x, VIP crown, etc.)
    let propBadgeText: Phaser.GameObjects.Text | null = null;
    if (p.type === 'giant') {
      badgeBg.fillStyle(def.badgeColor, 1);
      badgeBg.fillCircle(36, -264, 19);
      badgeBg.lineStyle(3.5, PALETTE.navyDeep, 1);
      badgeBg.strokeCircle(36, -264, 19);
      propBadgeText = this.add
        .text(36, -264, '×2', {
          fontFamily: '"Lalezar", sans-serif',
          fontSize: '22px',
          color: PALETTE.creamHex,
        })
        .setOrigin(0.5);
    }

    const patienceBg = this.add.graphics();
    const patienceFill = this.add.graphics();

    const children: Phaser.GameObjects.GameObject[] = [
      shadow,
      sprite,
      badgeBg,
      badgeText,
      patienceBg,
      patienceFill,
    ];
    if (propBadgeText) children.push(propBadgeText);
    container.add(children);
    this.floorPassengerLayer.add(container);

    container.setScale(0.5);
    container.setAlpha(0);
    this.tweens.add({
      targets: container,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      duration: 240,
      ease: 'Back.easeOut',
    });

    this.passengerVisuals.set(p.id, {
      passengerId: p.id,
      container,
      shadow,
      sprite,
      badgeBg,
      badgeText,
      propBadgeText,
      patienceBg,
      patienceFill,
      inCab: false,
      wasUrgent: false,
    });
  }

  private movePassengerToCab(p: Passenger): void {
    const vis = this.passengerVisuals.get(p.id);
    if (!vis) return;
    vis.inCab = true;

    this.floorPassengerLayer.remove(vis.container, false);
    this.building.getCabPassengerLayer().add(vis.container);

    const aboard = this.sim.getAboardPassengers();
    const targetX = this.computeCabinSlotX(aboard, p);
    const cabScale = this.getCabSpriteScale(p.type);

    vis.shadow.setScale(p.type === 'giant' ? 0.88 : 0.72);
    vis.sprite.setScale(cabScale);
    vis.sprite.setTexture(passengerV2TextureKey(p.type, 'happy'));
    vis.container.setPosition(p.side === 'left' ? -105 : 105, -14);

    // Compact destination bubble inside the cabin so 4 riders' bubbles never touch
    vis.badgeBg.setScale(0.68);
    vis.badgeText.setScale(0.76);
    if (vis.propBadgeText) vis.propBadgeText.setVisible(false);

    // Boarding hop + slide into assigned non-overlapping slot
    this.tweens.add({
      targets: vis.container,
      x: targetX,
      duration: 280,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (vis.sprite.active && !vis.wasUrgent) {
          vis.sprite.setTexture(passengerV2TextureKey(p.type, 'idle'));
        }
      },
    });
    this.tweens.add({
      targets: vis.sprite,
      y: -18,
      duration: 130,
      yoyo: true,
      ease: 'Sine.easeOut',
    });
  }

  private animatePassengerDelivery(
    p: Passenger,
    floor: number,
    coinsEarned: number,
    fastBonus: boolean,
    combo: number,
    partyBonus: boolean,
  ): void {
    const vis = this.passengerVisuals.get(p.id);
    if (vis) {
      vis.container.destroy();
      this.passengerVisuals.delete(p.id);
    }

    const y = floorIndexToY(floor, this.sim.floorCount) - 16;
    const exitDir = p.side === 'left' ? -1 : 1;
    const startX = LAYOUT.shaftCenterX + exitDir * 60;
    const endX = LAYOUT.shaftCenterX + exitDir * 220;

    // Delivered happy celebration sprite hopping out onto the floor
    const sp = this.add
      .sprite(startX, y, passengerV2TextureKey(p.type, 'happy'))
      .setOrigin(0.5, 1)
      .setScale(this.getFloorSpriteScale(p.type))
      .setFlipX(exitDir < 0)
      .setDepth(24);

    const reactionSymbol = p.type === 'vip' ? '👑★' : partyBonus ? '🎉2×' : fastBonus ? '★!' : '♥';
    const bubble = this.add
      .text(startX, y - 190, reactionSymbol, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '44px',
        color: PALETTE.goldHex,
        stroke: PALETTE.navyDeepHex,
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(85);

    this.tweens.add({
      targets: sp,
      x: endX,
      alpha: 0,
      duration: 750,
      ease: 'Quad.easeOut',
      onComplete: () => sp.destroy(),
    });
    this.tweens.add({
      targets: sp,
      y: y - 24,
      duration: 170,
      yoyo: true,
      repeat: 2,
      ease: 'Sine.easeOut',
    });

    this.tweens.add({
      targets: bubble,
      y: y - 260,
      alpha: 0,
      duration: 700,
      ease: 'Quad.easeOut',
      onComplete: () => bubble.destroy(),
    });

    // Burst of 3D gold coins flying to the Coins gauge (extra for VIP/Party!)
    const coinCount = Math.min(6, 1 + Math.floor(coinsEarned / 15));
    for (let i = 0; i < coinCount; i++) {
      const coin = this.add
        .image(LAYOUT.shaftCenterX + (i - (coinCount - 1) / 2) * 24, y - 110, 'art_coin_gold')
        .setDisplaySize(44, 44)
        .setDepth(96);
      this.tweens.add({
        targets: coin,
        x: this.coinGaugeIconPos.x,
        y: this.coinGaugeIconPos.y,
        scaleX: 0.45,
        scaleY: 0.45,
        delay: i * 50,
        duration: 500,
        ease: 'Cubic.easeIn',
        onComplete: () => coin.destroy(),
      });
    }

    const label = combo > 1 ? `+${coinsEarned}  x${combo}!` : `+${coinsEarned}`;
    this.spawnFloatingText(
      LAYOUT.shaftCenterX,
      y - 165,
      label,
      p.type === 'vip' || combo > 1 ? PALETTE.goldHex : PALETTE.creamHex,
      p.type === 'vip' || combo > 1 ? 52 : 44,
    );
  }

  private animatePassengerAngryLeave(p: Passenger): void {
    const vis = this.passengerVisuals.get(p.id);
    let x: number = LAYOUT.shaftCenterX;
    let y: number = floorIndexToY(p.originFloor, this.sim.floorCount) - 16;
    if (vis) {
      const world = vis.container.getWorldTransformMatrix();
      x = world.tx;
      y = world.ty;
      vis.container.destroy();
      this.passengerVisuals.delete(p.id);
    }

    const sp = this.add
      .sprite(x, y, passengerV2TextureKey(p.type, 'angry'))
      .setOrigin(0.5, 1)
      .setScale(this.getFloorSpriteScale(p.type))
      .setDepth(25);

    this.spawnFloatingText(x, y - 180, '💢 -1', PALETTE.coralHex, 44);

    this.tweens.add({
      targets: sp,
      y: y - 40,
      alpha: 0,
      duration: 550,
      ease: 'Quad.easeOut',
      onComplete: () => sp.destroy(),
    });
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    fontSize: number,
  ): void {
    const txt = this.add
      .text(x, y, text, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: `${fontSize}px`,
        color,
        stroke: PALETTE.navyDeepHex,
        strokeThickness: 9,
      })
      .setOrigin(0.5);
    this.fxLayer.add(txt);

    this.tweens.add({
      targets: txt,
      y: y - 95,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private syncPassengerVisuals(): void {
    const aboardList = this.sim.getAboardPassengers();
    const tSec = this.time.now * 0.001;
    const reducedMotion = saveManager.get().settings.reducedMotion;

    for (const p of this.sim.passengers) {
      const vis = this.passengerVisuals.get(p.id);
      if (!vis) continue;

      let movingHoriz = false;
      if (!vis.inCab) {
        const targetPos = this.getWaitingPosition(p);
        const dx = targetPos.x - vis.container.x;
        movingHoriz = Math.abs(dx) > 1.5;
        vis.container.x += dx * 0.2;
        vis.container.y = targetPos.y;
      } else {
        const targetX = this.computeCabinSlotX(aboardList, p);
        const dx = targetX - vis.container.x;
        movingHoriz = Math.abs(dx) > 1.5;
        vis.container.x += dx * 0.18;
      }

      const ratio = Math.max(0, Math.min(1, p.patience / p.maxPatience));
      const barW = vis.inCab ? (p.type === 'giant' ? 88 : 56) : 78;
      const barH = vis.inCab ? 12 : 14;
      const barY = vis.inCab ? -156 : -196;

      // Angry reaction when patience drops below 35%, idle/happy otherwise
      if (ratio < 0.35 && !vis.wasUrgent) {
        vis.wasUrgent = true;
        vis.sprite.setTexture(passengerV2TextureKey(p.type, 'angry'));
      } else if (ratio >= 0.35 && vis.wasUrgent) {
        vis.wasUrgent = false;
        vis.sprite.setTexture(passengerV2TextureKey(p.type, 'idle'));
      }

      // Expressive procedural animation: idle breathing, Genie floating, walking bounce, angry tremble
      if (!reducedMotion) {
        const phase = tSec * 4.2 + p.id * 1.3;
        const baseScale = vis.inCab
          ? this.getCabSpriteScale(p.type)
          : this.getFloorSpriteScale(p.type);
        if (movingHoriz) {
          vis.sprite.setRotation(Math.sin(tSec * 18 + p.id) * 0.08);
          vis.sprite.setScale(baseScale, baseScale * (1 + Math.abs(Math.sin(tSec * 18 + p.id)) * 0.06));
        } else if (vis.wasUrgent) {
          vis.sprite.setRotation(Math.sin(tSec * 28 + p.id) * 0.06);
          vis.sprite.setScale(baseScale * 1.03, baseScale * 0.97);
        } else {
          vis.sprite.setRotation(0);
          const breath = Math.sin(phase) * 0.025;
          vis.sprite.setScale(baseScale * (1 - breath * 0.5), baseScale * (1 + breath));
          if (p.type === 'shy_genie') {
            vis.sprite.y = -5 + Math.sin(tSec * 3.4 + p.id) * 6;
          }
        }
      }

      if (vis.inCab) {
        vis.badgeBg.setY(-26);
        vis.badgeText.setY(-190);
      } else {
        vis.badgeBg.setY(0);
        vis.badgeText.setY(-241);
        if (vis.propBadgeText) {
          vis.propBadgeText.setY(-264);
        }
      }

      vis.patienceBg.clear();
      vis.patienceBg.fillStyle(PALETTE.navyDeep, 0.96);
      vis.patienceBg.fillRoundedRect(-barW / 2 - 4, barY - 4, barW + 8, barH + 8, 8);

      const barColor =
        ratio > 0.5 ? PALETTE.teal : ratio > 0.25 ? PALETTE.gold : PALETTE.coral;
      vis.patienceFill.clear();
      vis.patienceFill.fillStyle(barColor, 1);
      vis.patienceFill.fillRoundedRect(-barW / 2, barY, Math.max(8, barW * ratio), barH, 6);
    }
  }

  private showEventBanner(eventType: RandomEventType, isWarning: boolean, partyFloor?: number): void {
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';

    let label = '';
    if (eventType === 'power_cut') {
      label = `⚡ ${t('eventPowerCut', lang)}`;
    } else if (eventType === 'party_floor') {
      const fNum = (partyFloor ?? 0) + 1;
      label = `🎉 ${t('eventPartyFloor', lang)} ${fNum} (2×)`;
    } else {
      label = `🔧 ${t('eventStuckButton', lang)}`;
    }

    const fullText = isWarning ? `${t('eventWarnPrefix', lang)} ${label}` : label;
    this.eventBannerText.setText(fullText);
    this.eventBannerText.setRTL(isRtl);

    const bgColor = isWarning ? PALETTE.coral : eventType === 'party_floor' ? PALETTE.teal : PALETTE.navy;
    this.eventBannerBg.clear();
    this.eventBannerBg.fillStyle(bgColor, 0.96);
    this.eventBannerBg.fillRoundedRect(-440, -34, 880, 68, 22);
    this.eventBannerBg.lineStyle(4.5, PALETTE.gold, 1);
    this.eventBannerBg.strokeRoundedRect(-440, -34, 880, 68, 22);

    this.eventBanner.setVisible(true);
    this.eventBanner.setScale(0.85);
    this.tweens.add({
      targets: this.eventBanner,
      scaleX: 1,
      scaleY: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });
  }

  private updateRandomEventVisuals(): void {
    this.powerCutOverlay.clear();
    this.partyFloorOverlay.clear();

    const ev = this.sim.activeEvent;
    if (!ev || ev.phase !== 'active') return;

    if (ev.type === 'power_cut') {
      // Darken the building except a warm bright spotlight around the elevator cab!
      const cabCenterY = this.sim.elevatorY - this.cameras.main.scrollY - LAYOUT.cabHeight / 2;
      const topH = Math.max(0, cabCenterY - 210 - LAYOUT.hudHeight);
      const botY = cabCenterY + 210;
      const botH = Math.max(0, LAYOUT.groundY - botY);

      this.powerCutOverlay.fillStyle(0x090f1d, 0.84);
      // Above spotlight band
      if (topH > 0) this.powerCutOverlay.fillRect(0, LAYOUT.hudHeight, LAYOUT.width, topH);
      // Below spotlight band
      if (botH > 0) this.powerCutOverlay.fillRect(0, botY, LAYOUT.width, botH);
      // Left & right of spotlight window
      this.powerCutOverlay.fillRect(0, cabCenterY - 210, LAYOUT.shaftCenterX - 240, 420);
      this.powerCutOverlay.fillRect(
        LAYOUT.shaftCenterX + 240,
        cabCenterY - 210,
        LAYOUT.width - (LAYOUT.shaftCenterX + 240),
        420,
      );
      // Soft golden elevator light halo
      this.powerCutOverlay.fillStyle(PALETTE.gold, 0.12);
      this.powerCutOverlay.fillCircle(LAYOUT.shaftCenterX, cabCenterY, 220);
    } else if (ev.type === 'party_floor' && ev.partyFloor !== undefined) {
      const floorBottom = floorIndexToY(ev.partyFloor, this.sim.floorCount);
      const floorTop = floorBottom - LAYOUT.floorHeight + 8;
      const pulse = 0.14 + Math.sin(this.sim.elapsedSec * 7) * 0.08;
      this.partyFloorOverlay.fillStyle(PALETTE.gold, pulse);
      this.partyFloorOverlay.fillRect(
        LAYOUT.buildingLeft + 10,
        floorTop,
        LAYOUT.buildingWidth - 20,
        LAYOUT.floorHeight - 16,
      );
      this.partyFloorOverlay.lineStyle(5, PALETTE.coral, 0.9);
      this.partyFloorOverlay.strokeRect(
        LAYOUT.buildingLeft + 12,
        floorTop + 2,
        LAYOUT.buildingWidth - 24,
        LAYOUT.floorHeight - 20,
      );
    }
  }

  private queuePassengerIntro(type: PassengerType): void {
    this.introQueue.push(type);
    if (!this.modalOpen) {
      this.showNextPassengerIntro();
    }
  }

  private showNextPassengerIntro(): void {
    const nextType = this.introQueue.shift();
    if (!nextType) return;

    this.sim.isPaused = true;
    this.modalOpen = true;
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';
    const def = PASSENGER_VISUALS[nextType];

    const { backdrop, panel } = createModalCard(this, 820, 760, t('newPassengerTitle', lang));
    backdrop.setDepth(180);
    panel.setDepth(181);
    this.overlayObjects.push(backdrop, panel);

    // Character preview with ground shadow & v2 cartoon portrait
    const shadow = this.add.ellipse(0, -48, 128, 28, PALETTE.navyDeep, 0.28);
    const sp = this.add
      .sprite(0, -46, passengerV2TextureKey(nextType, 'happy'))
      .setOrigin(0.5, 1)
      .setScale(nextType === 'giant' ? 0.72 : 0.78);

    const propCircle = this.add
      .circle(110, -190, 42, def.badgeColor, 1)
      .setStrokeStyle(6, PALETTE.navyDeep, 1);
    const propIcon = this.add
      .text(110, -190, def.propBadge, { fontSize: '46px' })
      .setOrigin(0.5);

    const nameTxt = this.add
      .text(0, 18, isRtl ? def.nameAr : def.nameEn, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '64px',
        color: PALETTE.navyHex,
        rtl: isRtl,
      })
      .setOrigin(0.5);

    const ruleTxt = this.add
      .text(0, 114, isRtl ? def.ruleAr : def.ruleEn, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '34px',
        fontStyle: '800',
        color: PALETTE.darkText,
        align: 'center',
        wordWrap: { width: 700 },
        rtl: isRtl,
      })
      .setOrigin(0.5);

    const okBtn = createKenneyButton(this, {
      x: 0,
      y: 266,
      width: 440,
      height: 122,
      label: t('gotIt', lang),
      variant: 'coral',
      fontSize: 44,
      onClick: () => {
        this.closeOverlays();
        if (this.introQueue.length > 0) {
          this.showNextPassengerIntro();
        } else {
          this.sim.isPaused = false;
        }
      },
    });

    panel.add([shadow, sp, propCircle, propIcon, nameTxt, ruleTxt, okBtn]);
  }

  private updateHUD(): void {
    if (this.displayedCoins !== this.sim.score) {
      const diff = this.sim.score - this.displayedCoins;
      const step = Math.sign(diff) * Math.max(1, Math.ceil(Math.abs(diff) * 0.25));
      this.displayedCoins = Math.abs(diff) <= Math.abs(step) ? this.sim.score : this.displayedCoins + step;
      this.coinsText.setText(formatNumber(this.displayedCoins));
    }

    if (this.sim.combo > 1 && this.sim.comboTimer > 0) {
      this.comboContainer.setVisible(true);
      const lang = saveManager.get().settings.language;
      this.comboText.setText(`${t('combo', lang)} x${this.sim.combo}`);
      const ratio = Math.max(0, Math.min(1, this.sim.comboTimer / BALANCE.comboWindowSec));
      this.comboBarFill.clear();
      this.comboBarFill.fillStyle(PALETTE.gold, 1);
      this.comboBarFill.fillRoundedRect(-84, 13, 168 * ratio, 5, 3);
    } else {
      this.comboContainer.setVisible(false);
    }

    const stuckActive =
      this.sim.activeEvent?.type === 'stuck_button' && this.sim.activeEvent.phase === 'active';

    // Highlight active/target/forced-stop floor on bottom 3D buttons
    for (const fb of this.floorButtons) {
      if (this.sim.forcedStopFloor === fb.floor) {
        fb.bg.setTint(0xff6b9d);
        fb.label.setColor('#FFFFFF');
      } else if (fb.floor === this.sim.currentFloor) {
        fb.bg.setTint(0x52e0cf);
        fb.label.setColor('#FFFFFF');
      } else if (fb.floor === this.sim.targetFloor) {
        fb.bg.setTint(0xffcf5c);
        fb.label.setColor('#FFF8D6');
      } else if (stuckActive) {
        fb.bg.setTint(0xd99b66);
        fb.label.setColor(PALETTE.creamHex);
      } else {
        fb.bg.clearTint();
        fb.label.setColor(PALETTE.creamHex);
      }
    }

    // Update 4 in-run Power-Up buttons (hidden during tutorial)
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';
    const hidePowerUps = this.sim.tutorialMode;
    for (const pb of this.powerUpButtons) {
      pb.container.setVisible(!hidePowerUps);
      if (hidePowerUps) continue;
      const def = POWER_UPS[pb.id];
      const activeSec =
        pb.id === 'turbo_motor'
          ? Math.ceil(this.sim.turboTimer)
          : pb.id === 'calm_music'
            ? Math.ceil(this.sim.calmMusicTimer)
            : 0;
      const maxed = pb.id === 'bigger_cabin' && this.sim.maxCapacity >= 8;
      const noStrike = pb.id === 'remove_strike' && this.sim.strikes <= 0;
      const canBuy = this.sim.score >= def.cost && !maxed && !noStrike;

      pb.bg.clear();
      const fill =
        activeSec > 0 ? PALETTE.teal : canBuy ? PALETTE.coral : 0x26344d;
      const stroke = activeSec > 0 || canBuy ? PALETTE.gold : 0x526585;
      pb.bg.fillStyle(fill, canBuy || activeSec > 0 ? 0.96 : 0.72);
      pb.bg.fillRoundedRect(-120, -22, 240, 44, 14);
      pb.bg.lineStyle(3, stroke, 1);
      pb.bg.strokeRoundedRect(-120, -22, 240, 44, 14);

      const name = isRtl ? def.nameAr : def.nameEn;
      const txt =
        activeSec > 0
          ? `${def.icon} ${activeSec}s`
          : maxed
            ? `${def.icon} MAX`
            : `${def.icon} ${name} (${def.cost})`;
      pb.label.setText(txt);
      pb.label.setAlpha(canBuy || activeSec > 0 ? 1 : 0.65);
    }

    if (this.levelDef && this.levelGoalText) {
      const timeSec = Math.ceil(this.sim.levelTimeRemaining ?? 0);
      this.levelGoalText.setText(
        `L${this.levelDef.level} 🎯 ${this.sim.deliveredCount}/${this.levelDef.targetDeliveries} ⏱ ${timeSec}s`,
      );
      this.levelGoalText.setColor(timeSec <= 15 ? PALETTE.coralHex : '#FFE68F');
    }

    if (this.runawaySheepText) {
      if (this.sim.runawaySheepFloor !== null) {
        const sy = floorIndexToY(this.sim.runawaySheepFloor, this.sim.floorCount) - 86;
        const hop = Math.abs(Math.sin(this.sim.elapsedSec * 7)) * 22;
        this.runawaySheepText.setVisible(true);
        this.runawaySheepText.setPosition(
          LAYOUT.shaftCenterX + Math.sin(this.sim.elapsedSec * 3.2) * 140,
          sy - hop,
        );
      } else {
        this.runawaySheepText.setVisible(false);
      }
    }
  }

  private updateStrikesHUD(strikes: number): void {
    for (let i = 0; i < this.strikeIcons.length; i++) {
      const lost = i < strikes;
      this.strikeIcons[i].setFillStyle(lost ? PALETTE.coral : PALETTE.teal, 1);
      this.strikeCrosses[i].setText(lost ? '✕' : '✓');
    }
  }

  private closeOverlays(): void {
    for (const obj of this.overlayObjects) {
      if (obj && obj.active) obj.destroy();
    }
    this.overlayObjects = [];
    this.modalOpen = false;
  }

  private openPauseMenu(): void {
    this.sim.isPaused = true;
    this.modalOpen = true;
    soundFX.pauseToggle(true);
    const lang = saveManager.get().settings.language;

    const { backdrop, panel } = createModalCard(this, 780, 820, t('paused', lang));
    backdrop.setDepth(180);
    panel.setDepth(181);
    this.overlayObjects.push(backdrop, panel);

    const resumeBtn = createKenneyButton(this, {
      x: 0,
      y: -210,
      width: 540,
      height: 124,
      label: t('resume', lang),
      variant: 'coral',
      fontSize: 44,
      onClick: () => {
        soundFX.pauseToggle(false);
        this.closeOverlays();
        this.sim.isPaused = false;
      },
    });

    const restartBtn = createKenneyButton(this, {
      x: 0,
      y: -60,
      width: 540,
      height: 124,
      label: t('restart', lang),
      variant: 'gold',
      fontSize: 42,
      onClick: () => {
        this.scene.restart({ mode: this.mode });
      },
    });

    const settingsBtn = createKenneyButton(this, {
      x: 0,
      y: 90,
      width: 540,
      height: 124,
      label: t('settings', lang),
      variant: 'navy',
      fontSize: 40,
      onClick: () => {
        this.closeOverlays();
        this.modalOpen = true;
        openSettingsOverlay(this, {
          onClose: () => {
            this.openPauseMenu();
          },
          onLanguageChanged: () => {
            this.scene.restart({ mode: this.mode });
          },
          onResetConfirmed: () => {
            this.scene.start('MainMenuScene');
          },
        });
      },
    });

    const homeBtn = createKenneyButton(this, {
      x: 0,
      y: 240,
      width: 540,
      height: 124,
      label: t('home', lang),
      variant: 'navy',
      fontSize: 40,
      onClick: () => {
        this.scene.start('MainMenuScene');
      },
    });

    panel.add([resumeBtn, restartBtn, settingsBtn, homeBtn]);
  }

  private openGameOverOverlay(
    score: number,
    delivered: number,
    isNewBest: boolean,
    reason?: 'strikes' | 'time_up',
  ): void {
    this.modalOpen = true;
    const lang = saveManager.get().settings.language;
    const save = saveManager.get();

    const { backdrop, panel } = createModalCard(this, 820, 920, t('gameOver', lang));
    backdrop.setDepth(180);
    panel.setDepth(181);
    this.overlayObjects.push(backdrop, panel);

    if (reason === 'time_up') {
      const timeRibbon = this.add
        .text(0, -352, lang === 'ar' ? '⏱ انتهى وقت المرحلة!' : "⏱ Time's Up!", {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '38px',
          color: PALETTE.coralHex,
          rtl: lang === 'ar',
        })
        .setOrigin(0.5);
      panel.add(timeRibbon);
    }

    if (isNewBest) {
      const ribbon = this.add
        .text(0, -310, `★ ${t('newBest', lang)} ★`, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '42px',
          color: PALETTE.coralHex,
          rtl: lang === 'ar',
        })
        .setOrigin(0.5);
      panel.add(ribbon);
    }

    const scoreLabel = this.add
      .text(0, -220, t('score', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '36px',
        fontStyle: '800',
        color: PALETTE.darkText,
        rtl: lang === 'ar',
      })
      .setOrigin(0.5);

    const scoreValue = this.add
      .text(0, -138, '0', {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '94px',
        color: PALETTE.navyHex,
      })
      .setOrigin(0.5);

    this.tweens.addCounter({
      from: 0,
      to: score,
      duration: 750,
      ease: 'Cubic.easeOut',
      onUpdate: (tw) => {
        scoreValue.setText(formatNumber(Math.round(tw.getValue() ?? 0)));
      },
    });

    const statsText = this.add
      .text(
        0,
        -18,
        `${t('bestScore', lang)}: ${formatNumber(save.bestScore)}\n${t('delivered', lang)}: ${formatNumber(delivered)}`,
        {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '36px',
          fontStyle: '800',
          color: PALETTE.tealHex,
          align: 'center',
          lineSpacing: 12,
          rtl: lang === 'ar',
        },
      )
      .setOrigin(0.5);

    const againBtn = createKenneyButton(this, {
      x: 0,
      y: 165,
      width: 560,
      height: 132,
      label: t('playAgain', lang),
      variant: 'coral',
      fontSize: 44,
      onClick: () => this.scene.restart({ mode: this.mode }),
    });

    const homeBtn = createKenneyButton(this, {
      x: 0,
      y: 315,
      width: 560,
      height: 124,
      label: t('home', lang),
      variant: 'navy',
      fontSize: 40,
      onClick: () => this.scene.start('MainMenuScene'),
    });

    panel.add([scoreLabel, scoreValue, statsText, againBtn, homeBtn]);

    if (this.newlyUnlockedThisRun.length > 0) {
      const def = UNLOCKABLE_FLOORS.find((f) => f.id === this.newlyUnlockedThisRun[0]);
      if (def) {
        const floorName = lang === 'ar' ? def.nameAr : def.nameEn;
        const unlockBadge = this.add
          .text(0, 74, `${def.reactionEmoji} ${t('floorUnlockedBanner', lang)} ${floorName}`, {
            fontFamily: '"Baloo Bhaijaan 2", sans-serif',
            fontSize: '30px',
            fontStyle: '800',
            color: PALETTE.coralHex,
            rtl: lang === 'ar',
          })
          .setOrigin(0.5);
        panel.add(unlockBadge);
      }
    }
  }

  private showFloorUnlockedToast(floorId: UnlockableFloorId): void {
    const def = UNLOCKABLE_FLOORS.find((f) => f.id === floorId);
    if (!def) return;
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';
    const floorName = isRtl ? def.nameAr : def.nameEn;
    const reducedMotion = saveManager.get().settings.reducedMotion;

    soundFX.coinDelivered(4);

    const toast = this.add.container(540, 210).setDepth(130);
    const bg = this.add.graphics();
    bg.fillStyle(PALETTE.navyDeep, 0.96);
    bg.fillRoundedRect(-440, -44, 880, 88, 26);
    bg.lineStyle(5, PALETTE.gold, 1);
    bg.strokeRoundedRect(-440, -44, 880, 88, 26);

    const label = this.add
      .text(0, -2, `🎉 ${t('floorUnlockedBanner', lang)} ${floorName} ${def.reactionEmoji}`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '38px',
        color: '#FFE68F',
        stroke: '#101829',
        strokeThickness: 6,
        rtl: isRtl,
      })
      .setOrigin(0.5);

    toast.add([bg, label]);
    toast.setScale(reducedMotion ? 1 : 0.8);
    toast.setAlpha(0);

    this.tweens.add({
      targets: toast,
      alpha: 1,
      scaleX: 1,
      scaleY: 1,
      duration: reducedMotion ? 100 : 280,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(3000, () => {
          this.tweens.add({
            targets: toast,
            alpha: 0,
            y: 170,
            duration: 320,
            onComplete: () => toast.destroy(),
          });
        });
      },
    });
  }

  private startInteractiveTutorial(): void {
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';

    this.tutorialStep = 'move';
    this.tutorialBoardTimer = 0;
    this.tutorialPulseTime = 0;

    this.tutorialHighlightGfx = this.add.graphics().setDepth(21);
    this.tutorialArrowText = this.add
      .text(LAYOUT.shaftCenterX, 0, '👇', { fontSize: '64px' })
      .setOrigin(0.5)
      .setDepth(109);

    const card = this.add.container(540, 1680).setDepth(110);
    const cardW = 840;
    const cardH = 150;

    const cardBg = this.add.graphics();
    cardBg.fillStyle(0x0b1220, 0.3);
    cardBg.fillRoundedRect(-cardW / 2 + 5, -cardH / 2 + 8, cardW, cardH, 24);
    cardBg.fillStyle(PALETTE.cream, 0.98);
    cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    cardBg.lineStyle(5, PALETTE.navyDeep, 1);
    cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
    cardBg.lineStyle(3, PALETTE.gold, 1);
    cardBg.strokeRoundedRect(-cardW / 2 + 6, -cardH / 2 + 6, cardW - 12, cardH - 12, 18);

    // Compact header band inside card
    cardBg.fillStyle(PALETTE.navy, 1);
    cardBg.fillRoundedRect(-cardW / 2 + 10, -cardH / 2 + 10, cardW - 20, 52, 14);

    const titleText = this.add
      .text(0, -cardH / 2 + 36, t('tutorialTitle', lang), {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '34px',
        color: '#FFE68F',
        stroke: '#101829',
        strokeThickness: 5,
        rtl: isRtl,
      })
      .setOrigin(0.5);

    const stepBadgeX = isRtl ? cardW / 2 - 66 : -cardW / 2 + 66;
    const stepBadgeBg = this.add.graphics();
    stepBadgeBg.fillStyle(PALETTE.teal, 1);
    stepBadgeBg.fillRoundedRect(stepBadgeX - 42, -cardH / 2 + 16, 84, 38, 12);
    stepBadgeBg.lineStyle(2.5, PALETTE.gold, 1);
    stepBadgeBg.strokeRoundedRect(stepBadgeX - 42, -cardH / 2 + 16, 84, 38, 12);

    this.tutorialStepBadgeText = this.add
      .text(stepBadgeX, -cardH / 2 + 36, '1 / 4', {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '26px',
        color: PALETTE.creamHex,
      })
      .setOrigin(0.5);

    // Prominent Skip button
    const skipX = isRtl ? -cardW / 2 + 80 : cardW / 2 - 80;
    const skipContainer = this.add.container(skipX, -cardH / 2 + 36);
    const skipBg = this.add.graphics();
    skipBg.fillStyle(PALETTE.coral, 1);
    skipBg.fillRoundedRect(-62, -20, 124, 40, 12);
    skipBg.lineStyle(2.5, PALETTE.cream, 1);
    skipBg.strokeRoundedRect(-62, -20, 124, 40, 12);
    const skipLabel = this.add
      .text(0, -1, t('skipTutorial', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '24px',
        fontStyle: '800',
        color: PALETTE.creamHex,
        rtl: isRtl,
      })
      .setOrigin(0.5);
    skipContainer.add([skipBg, skipLabel]);
    skipContainer.setSize(124, 40);
    skipContainer.setInteractive({ useHandCursor: true });
    skipContainer.on('pointerdown', () => {
      soundFX.click();
      this.finishInteractiveTutorial();
    });

    this.tutorialBodyText = this.add
      .text(0, 26, t('tutorialStepMove', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '30px',
        fontStyle: '800',
        color: PALETTE.navyDeepHex,
        align: 'center',
        wordWrap: { width: cardW - 60 },
        rtl: isRtl,
      })
      .setOrigin(0.5);

    // Start Playing button (shown only on Step 4)
    this.tutorialStartBtn = createKenneyButton(this, {
      x: 0,
      y: 136,
      width: 420,
      height: 100,
      label: t('tutorialStartBtn', lang),
      variant: 'coral',
      fontSize: 40,
      onClick: () => {
        this.finishInteractiveTutorial();
      },
    });
    this.tutorialStartBtn.setVisible(false);

    card.add([
      cardBg,
      titleText,
      stepBadgeBg,
      this.tutorialStepBadgeText,
      skipContainer,
      this.tutorialBodyText,
      this.tutorialStartBtn,
    ]);
    this.tutorialContainer = card;

    this.applyTutorialStepVisuals();
  }

  private applyTutorialStepVisuals(): void {
    if (!this.tutorialStep || !this.tutorialContainer || !this.tutorialBodyText || !this.tutorialStepBadgeText) {
      return;
    }
    const lang = saveManager.get().settings.language;
    const reducedMotion = saveManager.get().settings.reducedMotion;
    let targetCardY = 1680;

    if (this.tutorialStep === 'move') {
      this.tutorialStepBadgeText.setText('1 / 4');
      this.tutorialBodyText.setText(t('tutorialStepMove', lang));
      this.tutorialStartBtn?.setVisible(false);
      // Positioned cleanly over Floor 1 bottom so Floors 2-5 stay 100% uncovered!
      targetCardY = 1680;
    } else if (this.tutorialStep === 'board') {
      this.tutorialStepBadgeText.setText('2 / 4');
      this.tutorialBodyText.setText(t('tutorialStepBoard', lang));
      this.tutorialStartBtn?.setVisible(false);
      targetCardY = 1680;
    } else if (this.tutorialStep === 'deliver') {
      this.tutorialStepBadgeText.setText('3 / 4');
      this.tutorialBodyText.setText(t('tutorialStepDeliver', lang));
      this.tutorialStartBtn?.setVisible(false);
      targetCardY = 1680;
    } else if (this.tutorialStep === 'patience') {
      this.tutorialStepBadgeText.setText('4 / 4');
      this.tutorialBodyText.setText(t('tutorialStepPatience', lang));
      this.tutorialStartBtn?.setVisible(true);
      targetCardY = 310;
    }

    if (reducedMotion) {
      this.tutorialContainer.setY(targetCardY);
    } else {
      this.tweens.add({
        targets: this.tutorialContainer,
        y: targetCardY,
        duration: 280,
        ease: 'Cubic.easeOut',
      });
    }
  }

  private updateInteractiveTutorial(dt: number): void {
    if (!this.tutorialStep) return;

    this.tutorialPulseTime += dt;
    const reducedMotion = saveManager.get().settings.reducedMotion;
    const pulse = reducedMotion ? 0.8 : 0.45 + Math.sin(this.tutorialPulseTime * 6) * 0.35;
    const bob = reducedMotion ? 0 : Math.sin(this.tutorialPulseTime * 7) * 14;

    // Advance tutorial state based on live player actions
    if (this.tutorialStep === 'move') {
      if (this.sim.getAboardPassengers().length > 0) {
        this.tutorialStep = 'board';
        this.tutorialBoardTimer = 2.0;
        this.applyTutorialStepVisuals();
      }
    } else if (this.tutorialStep === 'board') {
      this.tutorialBoardTimer -= dt;
      if (this.tutorialBoardTimer <= 0 || this.sim.targetFloor === 4) {
        this.tutorialStep = 'deliver';
        this.applyTutorialStepVisuals();
      }
    } else if (this.tutorialStep === 'deliver') {
      if (this.sim.deliveredCount >= 1) {
        this.tutorialStep = 'patience';
        this.applyTutorialStepVisuals();
      }
    }

    // Draw target floor / HUD highlight
    if (this.tutorialHighlightGfx && this.tutorialArrowText) {
      this.tutorialHighlightGfx.clear();

      if (this.tutorialStep === 'move') {
        const floorBottom = floorIndexToY(1, this.sim.floorCount);
        const floorTop = floorBottom - LAYOUT.floorHeight + 8;
        this.tutorialHighlightGfx.lineStyle(8, PALETTE.gold, pulse);
        this.tutorialHighlightGfx.strokeRoundedRect(
          LAYOUT.buildingLeft + 14,
          floorTop + 4,
          LAYOUT.buildingWidth - 28,
          LAYOUT.floorHeight - 24,
          16,
        );
        this.tutorialHighlightGfx.fillStyle(PALETTE.gold, pulse * 0.14);
        this.tutorialHighlightGfx.fillRoundedRect(
          LAYOUT.buildingLeft + 14,
          floorTop + 4,
          LAYOUT.buildingWidth - 28,
          LAYOUT.floorHeight - 24,
          16,
        );
        this.tutorialArrowText.setVisible(true);
        this.tutorialArrowText.setText('👇');
        this.tutorialArrowText.setPosition(LAYOUT.shaftCenterX - 180, floorTop - 22 + bob);
      } else if (this.tutorialStep === 'board') {
        this.tutorialArrowText.setVisible(true);
        this.tutorialArrowText.setText('👆');
        this.tutorialArrowText.setPosition(LAYOUT.shaftCenterX, this.sim.elevatorY - LAYOUT.cabHeight - 48 + bob);
      } else if (this.tutorialStep === 'deliver') {
        const floorBottom = floorIndexToY(4, this.sim.floorCount);
        const floorTop = floorBottom - LAYOUT.floorHeight + 8;
        this.tutorialHighlightGfx.lineStyle(8, PALETTE.teal, pulse);
        this.tutorialHighlightGfx.strokeRoundedRect(
          LAYOUT.buildingLeft + 14,
          floorTop + 4,
          LAYOUT.buildingWidth - 28,
          LAYOUT.floorHeight - 24,
          16,
        );
        this.tutorialHighlightGfx.fillStyle(PALETTE.teal, pulse * 0.16);
        this.tutorialHighlightGfx.fillRoundedRect(
          LAYOUT.buildingLeft + 14,
          floorTop + 4,
          LAYOUT.buildingWidth - 28,
          LAYOUT.floorHeight - 24,
          16,
        );
        this.tutorialArrowText.setVisible(true);
        this.tutorialArrowText.setText('👇');
        this.tutorialArrowText.setPosition(LAYOUT.shaftCenterX, floorTop + 26 + bob);
      } else if (this.tutorialStep === 'patience') {
        // Highlight the 3 Strikes HUD area at the top center
        this.tutorialHighlightGfx.setDepth(108);
        this.tutorialHighlightGfx.lineStyle(7, PALETTE.coral, pulse);
        this.tutorialHighlightGfx.strokeRoundedRect(390, 18, 300, 92, 24);
        this.tutorialArrowText.setVisible(true);
        this.tutorialArrowText.setText('👆');
        this.tutorialArrowText.setPosition(540, 152 + bob);
      }
    }
  }

  private finishInteractiveTutorial(): void {
    this.tutorialStep = null;
    this.sim.tutorialMode = false;
    saveManager.setTutorialCompleted(true);

    if (this.tutorialContainer) {
      this.tutorialContainer.destroy();
      this.tutorialContainer = null;
    }
    if (this.tutorialHighlightGfx) {
      this.tutorialHighlightGfx.destroy();
      this.tutorialHighlightGfx = null;
    }
    if (this.tutorialArrowText) {
      this.tutorialArrowText.destroy();
      this.tutorialArrowText = null;
    }
    this.tutorialBodyText = null;
    this.tutorialStepBadgeText = null;
    this.tutorialStartBtn = null;

    // Ensure the building has lively waiting passengers right after finishing/skipping tutorial
    const waiting = this.sim.passengers.filter((p) => p.state === 'waiting').length;
    if (waiting < 2) {
      const p1 = this.sim.spawnPassenger({ type: 'resident', originFloor: 2, destFloor: 0, side: 'right' });
      const p2 = this.sim.spawnPassenger({ type: 'resident', originFloor: 4, destFloor: 1, side: 'left' });
      this.sim.drainEvents();
      if (p1) this.createPassengerVisual(p1);
      if (p2) this.createPassengerVisual(p2);
    }
  }

  private updateJuice(dt: number): void {
    if (this.sim.isPaused || this.sim.isGameOver || this.sim.tutorialMode) return;
    const reducedMotion = saveManager.get().settings.reducedMotion;

    // 1. Combo Fire Effect when combo >= 3!
    if (!reducedMotion && this.sim.combo >= 3 && this.sim.comboTimer > 0) {
      this.comboFireTimer -= dt;
      if (this.comboFireTimer <= 0) {
        this.comboFireTimer = 0.08;
        const colors = [0xff6b35, 0xf2b441, 0xffd166, 0xf26b5b];
        const col = colors[Math.floor(Math.random() * colors.length)];
        const fx = 540 + (Math.random() - 0.5) * 160;
        const flame = this.add.circle(fx, 118, 7 + Math.random() * 6, col, 0.92).setDepth(93);
        this.tweens.add({
          targets: flame,
          y: 66 - Math.random() * 26,
          x: fx + (Math.random() - 0.5) * 28,
          alpha: 0,
          scaleX: 0.2,
          scaleY: 0.2,
          duration: 420,
          ease: 'Quad.easeOut',
          onComplete: () => flame.destroy(),
        });
      }
    }

    // 2. Periodic funny Arabic/English speech bubbles on waiting passengers!
    this.speechBubbleTimer -= dt;
    if (this.speechBubbleTimer <= 0) {
      this.speechBubbleTimer = 4.6 + Math.random() * 2.4;
      const waiting = this.sim.passengers.filter((p) => p.state === 'waiting');
      if (waiting.length > 0) {
        const chosen = waiting[Math.floor(Math.random() * waiting.length)];
        this.spawnFunnySpeechBubble(chosen);
      }
    }
  }

  private spawnFunnySpeechBubble(p: Passenger): void {
    const vis = this.passengerVisuals.get(p.id);
    if (!vis) return;
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';
    const lines = FUNNY_BUBBLES[p.type]?.[lang] ?? FUNNY_BUBBLES.resident[lang];
    const line = lines[Math.floor(Math.random() * lines.length)];

    const world = vis.container.getWorldTransformMatrix();
    const isAboard = p.state === 'aboard';
    // Keep speech bubbles clear of shaft floor numbers (x = 540) and high above destination bubble + patience bar (top ~ -288)
    const bx = isAboard
      ? LAYOUT.shaftCenterX
      : p.side === 'left'
        ? Math.max(175, Math.min(340, world.tx))
        : Math.max(740, Math.min(905, world.tx));
    const minVisibleY = this.cameras.main.scrollY + LAYOUT.hudHeight + 52;
    const by = Math.max(minVisibleY, world.ty - (isAboard ? 286 : 332));

    const bubble = this.add.container(bx, by).setDepth(86);
    const txt = this.add
      .text(0, 0, line, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '24px',
        fontStyle: '800',
        color: PALETTE.navyDeepHex,
        rtl: isRtl,
      })
      .setOrigin(0.5);

    const padW = Math.max(120, txt.width + 32);
    const bg = this.add.graphics();
    bg.fillStyle(PALETTE.cream, 0.96);
    bg.fillRoundedRect(-padW / 2, -24, padW, 48, 16);
    bg.lineStyle(3.5, PALETTE.navyDeep, 1);
    bg.strokeRoundedRect(-padW / 2, -24, padW, 48, 16);

    bubble.add([bg, txt]);
    bubble.setScale(0.6);
    this.tweens.add({
      targets: bubble,
      scaleX: 1,
      scaleY: 1,
      y: by - 18,
      duration: 200,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.time.delayedCall(1500, () => {
          this.tweens.add({
            targets: bubble,
            alpha: 0,
            y: by - 46,
            duration: 320,
            onComplete: () => bubble.destroy(),
          });
        });
      },
    });
  }

  private openRunUpgradeModal(choices: RunUpgradeId[], milestone: number): void {
    this.sim.isPaused = true;
    this.modalOpen = true;
    soundFX.achievementFanfare();
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';

    const { backdrop, panel } = createModalCard(this, 880, 1020, t('upgradeModalTitle', lang));
    backdrop.setDepth(180);
    panel.setDepth(181);
    this.overlayObjects.push(backdrop, panel);

    const sub = this.add
      .text(0, -370, `⭐ ${milestone} — ${t('upgradeModalSub', lang)}`, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '32px',
        fontStyle: '800',
        color: PALETTE.tealHex,
        rtl: isRtl,
      })
      .setOrigin(0.5);
    panel.add(sub);

    choices.forEach((choiceId, idx) => {
      const def = RUN_UPGRADES.find((u) => u.id === choiceId);
      if (!def) return;
      const cy = -180 + idx * 230;
      const cardW = 760;
      const cardH = 192;

      const card = this.add.container(0, cy);
      const bg = this.add.graphics();
      bg.fillStyle(0xfff8e2, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);
      bg.lineStyle(5, PALETTE.navy, 1);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);
      bg.lineStyle(3, PALETTE.gold, 1);
      bg.strokeRoundedRect(-cardW / 2 + 6, -cardH / 2 + 6, cardW - 12, cardH - 12, 18);

      const iconX = isRtl ? cardW / 2 - 84 : -cardW / 2 + 84;
      bg.fillStyle(PALETTE.teal, 1);
      bg.fillCircle(iconX, 0, 54);
      bg.lineStyle(4, PALETTE.gold, 1);
      bg.strokeCircle(iconX, 0, 54);

      const iconTxt = this.add.text(iconX, 0, def.icon, { fontSize: '48px' }).setOrigin(0.5);
      const textX = isRtl ? -58 : 58;
      const nameTxt = this.add
        .text(textX, -32, isRtl ? def.nameAr : def.nameEn, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '42px',
          color: PALETTE.navyDeepHex,
          rtl: isRtl,
        })
        .setOrigin(0.5);
      const descTxt = this.add
        .text(textX, 28, isRtl ? def.descAr : def.descEn, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '28px',
          fontStyle: '800',
          color: PALETTE.darkText,
          align: 'center',
          wordWrap: { width: 520 },
          rtl: isRtl,
        })
        .setOrigin(0.5);

      card.add([bg, iconTxt, nameTxt, descTxt]);
      card.setSize(cardW, cardH);
      card.setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => {
        soundFX.coinDelivered(4);
        this.sim.applyRunUpgrade(choiceId);
        this.closeOverlays();
        this.sim.isPaused = false;
      });

      panel.add(card);
    });
  }

  private showBossBanner(boss: BossType): void {
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';
    const msg =
      boss === 'wedding_party'
        ? `💒 ${t('bossWedding', lang)}`
        : boss === 'moving_day'
          ? `🛋️ ${t('bossMoving', lang)}`
          : `🐑 ${t('bossSheep', lang)}`;

    this.eventBannerText.setText(msg);
    this.eventBannerText.setRTL(isRtl);
    this.eventBannerBg.clear();
    this.eventBannerBg.fillStyle(PALETTE.coral, 0.96);
    this.eventBannerBg.fillRoundedRect(-460, -36, 920, 72, 22);
    this.eventBannerBg.lineStyle(4.5, PALETTE.gold, 1);
    this.eventBannerBg.strokeRoundedRect(-460, -36, 920, 72, 22);
    this.eventBanner.setVisible(true);
    this.time.delayedCall(4500, () => {
      if (this.eventBanner.active && !this.sim.activeEvent) {
        this.eventBanner.setVisible(false);
      }
    });
  }

  private openLevelCompleteOverlay(
    level: number,
    stars: number,
    score: number,
    delivered: number,
  ): void {
    this.modalOpen = true;
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';

    const { backdrop, panel } = createModalCard(
      this,
      840,
      980,
      `${t('levelComplete', lang)} (${level})`,
    );
    backdrop.setDepth(180);
    panel.setDepth(181);
    this.overlayObjects.push(backdrop, panel);

    const starsStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    const starsTxt = this.add
      .text(0, -270, starsStr, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '96px',
        color: PALETTE.goldHex,
        stroke: PALETTE.navyDeepHex,
        strokeThickness: 10,
      })
      .setOrigin(0.5);

    const statsTxt = this.add
      .text(
        0,
        -110,
        `${t('score', lang)}: ${formatNumber(score)}\n${t('delivered', lang)}: ${formatNumber(delivered)}`,
        {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '38px',
          fontStyle: '800',
          color: PALETTE.tealHex,
          align: 'center',
          lineSpacing: 12,
          rtl: isRtl,
        },
      )
      .setOrigin(0.5);

    const items: Phaser.GameObjects.GameObject[] = [starsTxt, statsTxt];

    if (level < LEVELS.length) {
      const nextBtn = createKenneyButton(this, {
        x: 0,
        y: 85,
        width: 560,
        height: 128,
        label: `${t('nextLevel', lang)} (${level + 1})`,
        variant: 'coral',
        fontSize: 42,
        onClick: () => this.scene.restart({ mode: 'level', levelNumber: level + 1 }),
      });
      items.push(nextBtn);
    }

    const replayBtn = createKenneyButton(this, {
      x: 0,
      y: 230,
      width: 560,
      height: 118,
      label: t('playAgain', lang),
      variant: 'gold',
      fontSize: 40,
      onClick: () => this.scene.restart({ mode: 'level', levelNumber: level }),
    });

    const homeBtn = createKenneyButton(this, {
      x: 0,
      y: 365,
      width: 560,
      height: 114,
      label: t('home', lang),
      variant: 'navy',
      fontSize: 38,
      onClick: () => this.scene.start('MainMenuScene'),
    });

    items.push(replayBtn, homeBtn);
    panel.add(items);
  }
}
