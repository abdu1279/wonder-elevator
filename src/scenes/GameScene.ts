import Phaser from 'phaser';
import {
  BALANCE,
  LAYOUT,
  PALETTE,
  PASSENGER_VISUALS,
  UNLOCKABLE_FLOORS,
  floorIndexToY,
  yToNearestFloorIndex,
  type PassengerType,
  type RandomEventType,
  type UnlockableFloorId,
} from '../config/gameConfig';
import { ElevatorSim, type Passenger } from '../core/ElevatorSim';
import { BuildingRenderer } from '../game/BuildingRenderer';
import { RoomManager } from '../game/RoomManager';
import { charTextureKey } from '../game/AssetLoader';
import { createKenneyButton, createModalCard } from '../game/UIComponents';
import { openSettingsOverlay } from '../game/SettingsOverlay';
import { soundFX } from '../game/SoundFX';
import { saveManager } from '../state/saveManager';
import { formatNumber, t } from '../i18n/translations';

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

  constructor() {
    super('GameScene');
  }

  public init(data?: { mode?: 'standard' | 'daily' }): void {
    this.mode = data?.mode ?? 'standard';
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
    soundFX.syncMusicWithSettings();

    const runTutorial = this.shouldStartTutorial();
    this.activeUnlockedFloors = this.resolveActiveUnlockedFloors();

    const rng = this.mode === 'daily' ? createDailyRng() : Math.random;
    this.sim = new ElevatorSim({
      floorCount: BALANCE.startFloors,
      rng,
      autoSpawn: true,
      autoEvents: true,
      tutorialMode: runTutorial,
      seenTypes: saveManager.get().seenPassengers,
    });

    if (runTutorial) {
      // Single clear tutorial passenger on Floor 2 going to Floor 5
      this.sim.spawnPassenger({ type: 'resident', originFloor: 1, destFloor: 4, side: 'left' });
    } else {
      // Spawn 3 initial passengers across different floors so the building is immediately lively
      this.sim.spawnPassenger({ type: 'resident', originFloor: 1, destFloor: 4, side: 'left' });
      this.sim.spawnPassenger({ type: 'resident', originFloor: 2, destFloor: 0, side: 'right' });
      this.sim.spawnPassenger({ type: 'resident', originFloor: 4, destFloor: 1, side: 'left' });
    }

    // Building structure + all 10 unique illustrated SVG rooms (plus unlocked special floors)
    this.building = new BuildingRenderer(this, this.sim.floorCount);
    this.rooms = new RoomManager(this, this.sim.floorCount, this.activeUnlockedFloors);

    this.floorPassengerLayer = this.add.container(0, 0).setDepth(22);
    this.fxLayer = this.add.container(0, 0).setDepth(80);

    // Random Event FX layers
    this.partyFloorOverlay = this.add.graphics().setDepth(23);
    this.powerCutOverlay = this.add.graphics().setDepth(75);
    this.createEventBanner();

    // Sync initial spawned passengers to visuals
    this.sim.drainEvents();
    for (const p of this.sim.passengers) {
      this.createPassengerVisual(p);
    }

    this.createHUD();
    this.createBottomControlBar();
    this.setupControls();

    if (runTutorial) {
      this.startInteractiveTutorial();
    }
  }

  private createEventBanner(): void {
    this.eventBanner = this.add.container(540, 192).setDepth(98).setVisible(false);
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

    // Brushed Navy-and-Brass Top HUD Bar matching Main Menu Console
    const hudBg = this.add.graphics().setDepth(90);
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
    const coinsGauge = this.add.graphics().setDepth(91);
    coinsGauge.fillStyle(0x111a2b, 1);
    coinsGauge.fillRoundedRect(coinsX - 168, 26, 336, 82, 24);
    coinsGauge.lineStyle(4.5, PALETTE.gold, 1);
    coinsGauge.strokeRoundedRect(coinsX - 168, 26, 336, 82, 24);

    const coinIconX = coinsX - 118;
    this.coinGaugeIconPos = { x: coinIconX, y: 67 };
    this.add
      .image(coinIconX, 67, 'art_coin_gold')
      .setDisplaySize(54, 54)
      .setDepth(92);

    this.coinsText = this.add
      .text(coinsX + 26, 69, '0', {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '54px',
        color: '#FFE68F',
        stroke: '#0B1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(92);

    // 3 Brass-rimmed Strike medallions (center)
    const strikesCenterX = 540;
    this.strikeIcons = [];
    this.strikeCrosses = [];
    for (let i = 0; i < BALANCE.maxStrikes; i++) {
      const sx = strikesCenterX + (i - 1) * 76;
      const circle = this.add
        .circle(sx, 62, 29, PALETTE.teal, 1)
        .setStrokeStyle(5, PALETTE.gold, 1)
        .setDepth(92);
      const cross = this.add
        .text(sx, 62, '✓', {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '30px',
          fontStyle: '800',
          color: PALETTE.creamHex,
        })
        .setOrigin(0.5)
        .setDepth(93);
      this.strikeIcons.push(circle);
      this.strikeCrosses.push(cross);
    }

    // Combo badge (Lalezar numeral + countdown bar)
    this.comboContainer = this.add.container(strikesCenterX, 114).setDepth(94).setVisible(false);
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
    pauseBtn.setDepth(95);

    if (this.mode === 'daily') {
      this.add
        .text(isRtl ? 260 : 820, 68, t('dailySeedLabel', lang), {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '26px',
          fontStyle: '800',
          color: PALETTE.goldHex,
          rtl: isRtl,
        })
        .setOrigin(0.5)
        .setDepth(92);
    }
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

  private createBottomControlBar(): void {
    // Brushed Navy-and-Brass Bottom Floor Console Strip
    const barTop = LAYOUT.groundY;
    const barGfx = this.add.graphics().setDepth(90);
    barGfx.fillGradientStyle(0x283b5c, 0x283b5c, 0x162238, 0x162238, 1);
    barGfx.fillRect(0, barTop, LAYOUT.width, LAYOUT.height - barTop);
    barGfx.fillGradientStyle(0xffe699, 0xffe699, 0xb87614, 0xb87614, 1);
    barGfx.fillRect(0, barTop, LAYOUT.width, 9);

    const barY = 1860;
    const spacing = 184;
    const startX = 540 - ((this.sim.floorCount - 1) * spacing) / 2;

    for (let f = 0; f < this.sim.floorCount; f++) {
      const bx = startX + f * spacing;
      const c = this.add.container(bx, barY).setDepth(92);
      const bg = this.add.image(0, 0, 'art_btn_chunky_icon').setDisplaySize(108, 108);
      const label = this.add
        .text(0, -4, `${f + 1}`, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '54px',
          color: PALETTE.creamHex,
          stroke: '#141E30',
          strokeThickness: 7,
        })
        .setOrigin(0.5);
      c.add([bg, label]);
      c.setSize(108, 108);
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
      currentFloor: this.sim.currentFloor,
      targetFloor: this.sim.targetFloor,
      doorState: this.sim.doorState,
      aboardCount: this.sim.getAboardPassengers().length,
      waitingCount: this.sim.passengers.filter((p) => p.state === 'waiting').length,
      score: this.sim.score,
      deliveredCount: this.sim.deliveredCount,
      strikes: this.sim.strikes,
      combo: this.sim.combo,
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
        const tappedFloor = yToNearestFloorIndex(pointer.y + LAYOUT.floorHeight * 0.45, this.sim.floorCount);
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

      const digitKeys = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'];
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
    );

    this.syncPassengerVisuals();
    this.updateRandomEventVisuals();
    this.updateInteractiveTutorial(dt);
    this.updateHUD();
  }

  private handleSimEvent(ev: ReturnType<ElevatorSim['drainEvents']>[number]): void {
    const reducedMotion = saveManager.get().settings.reducedMotion;
    const lang = saveManager.get().settings.language;

    switch (ev.type) {
      case 'elevator_arrived':
        soundFX.bellDing();
        this.building.triggerArrivalSquash(ev.impactSpeed, reducedMotion);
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
          this.cameras.main.shake(220, 0.008);
        }
        if (saveManager.get().settings.vibration && typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(120);
        }
        break;
      case 'genie_vanished': {
        this.animateGenieVanish(ev.passenger);
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor) - LAYOUT.cabHeight - 24,
          `🪔 ${t('genieVanished', lang)}`,
          PALETTE.tealHex,
          36,
        );
        break;
      }
      case 'egg_broken': {
        soundFX.strikeAlarm(false);
        if (!reducedMotion) this.cameras.main.shake(150, 0.005);
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor) - LAYOUT.cabHeight - 24,
          `🥚💥 ${t('eggBroken', lang)}`,
          PALETTE.coralHex,
          40,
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
      case 'game_over': {
        soundFX.gameOverJingle();
        const { isNewBest, newlyUnlockedFloors } = saveManager.recordRun(ev.score, ev.delivered, {
          maxCombo: this.runMaxCombo,
          isDaily: this.mode === 'daily',
        });
        for (const fid of newlyUnlockedFloors) {
          if (!this.newlyUnlockedThisRun.includes(fid)) {
            this.newlyUnlockedThisRun.push(fid);
          }
        }
        this.time.delayedCall(550, () => {
          this.openGameOverOverlay(ev.score, ev.delivered, isNewBest);
        });
        break;
      }
    }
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

  private createPassengerVisual(p: Passenger): void {
    const pos = this.getWaitingPosition(p);
    const container = this.add.container(pos.x, pos.y);
    const def = PASSENGER_VISUALS[p.type];
    const baseScale = 0.78 * def.scale;

    // Soft dark ground shadow under character's feet
    const shadow = this.add.ellipse(0, -2, 82 * def.scale, 20, PALETTE.navyDeep, 0.36);

    const sprite = this.add
      .sprite(0, 0, charTextureKey(p.spriteId, 'idle'))
      .setOrigin(0.5, 1)
      .setScale(baseScale)
      .setTint(p.tint)
      .setFlipX(p.side === 'right');

    // Crisp speech-pill destination bubble with Lalezar numeral
    const badgeBg = this.add.graphics();
    badgeBg.fillStyle(PALETTE.cream, 1);
    badgeBg.fillTriangle(-10, -214, 10, -214, 0, -200);
    badgeBg.fillRoundedRect(-36, -270, 72, 58, 16);
    badgeBg.lineStyle(4.5, PALETTE.navy, 1);
    badgeBg.strokeRoundedRect(-36, -270, 72, 58, 16);
    badgeBg.fillStyle(PALETTE.gold, 1);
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

    // Distinct prop icon medallion for special passengers (non-resident)
    let propBadgeText: Phaser.GameObjects.Text | null = null;
    if (p.type !== 'resident') {
      badgeBg.fillStyle(def.badgeColor, 1);
      badgeBg.fillCircle(36, -264, 20);
      badgeBg.lineStyle(3.5, PALETTE.navyDeep, 1);
      badgeBg.strokeCircle(36, -264, 20);
      propBadgeText = this.add
        .text(36, -264, def.propBadge, {
          fontSize: '24px',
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
    const idx = Math.max(0, aboard.findIndex((item) => item.id === p.id));
    const slotOffsets = [-64, -22, 22, 64];
    const targetX = slotOffsets[idx % slotOffsets.length];
    const def = PASSENGER_VISUALS[p.type];

    vis.shadow.setScale(0.8);
    vis.sprite.setScale(0.66 * Math.min(1.12, def.scale));
    vis.sprite.play(`anim_${p.spriteId}_walk`);
    vis.container.setPosition(p.side === 'left' ? -105 : 105, -14);

    this.tweens.add({
      targets: vis.container,
      x: targetX,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => {
        if (vis.sprite.active) {
          vis.sprite.stop();
          vis.sprite.setTexture(charTextureKey(p.spriteId, 'idle'));
        }
      },
    });
  }

  private animateGenieVanish(p: Passenger): void {
    const vis = this.passengerVisuals.get(p.id);
    let x: number = LAYOUT.shaftCenterX;
    let y: number = this.sim.elevatorY - 90;
    if (vis) {
      const world = vis.container.getWorldTransformMatrix();
      x = world.tx;
      y = world.ty - 70;
      vis.container.destroy();
      this.passengerVisuals.delete(p.id);
    }

    // Puff of teal magic smoke circles
    for (let i = 0; i < 8; i++) {
      const puff = this.add
        .circle(x, y, 14 + (i % 3) * 6, i % 2 === 0 ? PALETTE.teal : PALETTE.cream, 0.85)
        .setDepth(84);
      const ang = (Math.PI * 2 * i) / 8;
      this.tweens.add({
        targets: puff,
        x: x + Math.cos(ang) * 72,
        y: y + Math.sin(ang) * 72 - 25,
        alpha: 0,
        scaleX: 1.8,
        scaleY: 1.8,
        duration: 520,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }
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

    const sp = this.add
      .sprite(startX, y, charTextureKey(p.spriteId, 'cheer0'))
      .setOrigin(0.5, 1)
      .setScale(0.78 * PASSENGER_VISUALS[p.type].scale)
      .setTint(p.tint)
      .setFlipX(exitDir < 0)
      .setDepth(24);
    sp.play(`anim_${p.spriteId}_cheer`);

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
      .sprite(x, y, charTextureKey(p.spriteId, 'hurt'))
      .setOrigin(0.5, 1)
      .setScale(0.78)
      .setTint(0xff9999)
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
    const slotOffsets = [-64, -22, 22, 64];

    for (const p of this.sim.passengers) {
      const vis = this.passengerVisuals.get(p.id);
      if (!vis) continue;

      if (!vis.inCab) {
        const targetPos = this.getWaitingPosition(p);
        vis.container.x += (targetPos.x - vis.container.x) * 0.2;
        vis.container.y = targetPos.y;
      } else {
        const idx = Math.max(0, aboardList.findIndex((item) => item.id === p.id));
        const targetX = slotOffsets[idx % slotOffsets.length];
        vis.container.x += (targetX - vis.container.x) * 0.18;
      }

      const ratio = Math.max(0, Math.min(1, p.patience / p.maxPatience));
      const barW = 78;
      const barH = 14;
      const barY = vis.inCab ? -168 : -194;

      // Urgent waiting reaction: switch sprite to 'think' pose when patience drops below 35%
      if (ratio < 0.35 && !vis.wasUrgent && !vis.sprite.anims.isPlaying) {
        vis.wasUrgent = true;
        vis.sprite.setTexture(charTextureKey(p.spriteId, 'think'));
      }

      vis.badgeBg.setY(vis.inCab ? 36 : 0);
      vis.badgeText.setY(vis.inCab ? -205 : -241);
      if (vis.propBadgeText) {
        vis.propBadgeText.setY(vis.inCab ? -228 : -264);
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
      const cabCenterY = this.sim.elevatorY - LAYOUT.cabHeight / 2;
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

    // Character preview with ground shadow & prop medallion
    const shadow = this.add.ellipse(0, -48, 128, 28, PALETTE.navyDeep, 0.32);
    const sp = this.add
      .sprite(0, -46, charTextureKey(def.spriteId, 'cheer0'))
      .setOrigin(0.5, 1)
      .setScale(1.05 * Math.min(1.15, def.scale))
      .setTint(def.tint);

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

    // Highlight active/target floor on bottom 3D buttons
    for (const fb of this.floorButtons) {
      if (fb.floor === this.sim.currentFloor) {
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

  private openGameOverOverlay(score: number, delivered: number, isNewBest: boolean): void {
    this.modalOpen = true;
    const lang = saveManager.get().settings.language;
    const save = saveManager.get();

    const { backdrop, panel } = createModalCard(this, 820, 920, t('gameOver', lang));
    backdrop.setDepth(180);
    panel.setDepth(181);
    this.overlayObjects.push(backdrop, panel);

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

    const card = this.add.container(540, 320).setDepth(110);
    const cardW = 920;
    const cardH = 216;

    const cardBg = this.add.graphics();
    cardBg.fillStyle(0x0b1220, 0.32);
    cardBg.fillRoundedRect(-cardW / 2 + 6, -cardH / 2 + 10, cardW, cardH, 30);
    cardBg.fillStyle(PALETTE.cream, 0.98);
    cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 28);
    cardBg.lineStyle(6, PALETTE.navyDeep, 1);
    cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 28);
    cardBg.lineStyle(3.5, PALETTE.gold, 1);
    cardBg.strokeRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 22);

    // Header band inside card
    cardBg.fillStyle(PALETTE.navy, 1);
    cardBg.fillRoundedRect(-cardW / 2 + 14, -cardH / 2 + 14, cardW - 28, 66, 18);

    const titleText = this.add
      .text(0, -cardH / 2 + 47, t('tutorialTitle', lang), {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '42px',
        color: '#FFE68F',
        stroke: '#101829',
        strokeThickness: 6,
        rtl: isRtl,
      })
      .setOrigin(0.5);

    const stepBadgeX = isRtl ? cardW / 2 - 74 : -cardW / 2 + 74;
    const stepBadgeBg = this.add.graphics();
    stepBadgeBg.fillStyle(PALETTE.teal, 1);
    stepBadgeBg.fillRoundedRect(stepBadgeX - 48, -cardH / 2 + 24, 96, 46, 14);
    stepBadgeBg.lineStyle(3, PALETTE.gold, 1);
    stepBadgeBg.strokeRoundedRect(stepBadgeX - 48, -cardH / 2 + 24, 96, 46, 14);

    this.tutorialStepBadgeText = this.add
      .text(stepBadgeX, -cardH / 2 + 47, '1 / 4', {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '32px',
        color: PALETTE.creamHex,
      })
      .setOrigin(0.5);

    // Prominent Skip button (>= 48dp touch target)
    const skipX = isRtl ? -cardW / 2 + 94 : cardW / 2 - 94;
    const skipContainer = this.add.container(skipX, -cardH / 2 + 47);
    const skipBg = this.add.graphics();
    skipBg.fillStyle(PALETTE.coral, 1);
    skipBg.fillRoundedRect(-72, -26, 144, 52, 14);
    skipBg.lineStyle(3, PALETTE.cream, 1);
    skipBg.strokeRoundedRect(-72, -26, 144, 52, 14);
    const skipLabel = this.add
      .text(0, -1, t('skipTutorial', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '28px',
        fontStyle: '800',
        color: PALETTE.creamHex,
        rtl: isRtl,
      })
      .setOrigin(0.5);
    skipContainer.add([skipBg, skipLabel]);
    skipContainer.setSize(144, 52);
    skipContainer.setInteractive({ useHandCursor: true });
    skipContainer.on('pointerdown', () => {
      soundFX.click();
      this.finishInteractiveTutorial();
    });

    this.tutorialBodyText = this.add
      .text(0, 34, t('tutorialStepMove', lang), {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '36px',
        fontStyle: '800',
        color: PALETTE.navyDeepHex,
        align: 'center',
        wordWrap: { width: cardW - 72 },
        rtl: isRtl,
      })
      .setOrigin(0.5);

    // Start Playing button (shown only on Step 4)
    this.tutorialStartBtn = createKenneyButton(this, {
      x: 0,
      y: 160,
      width: 460,
      height: 112,
      label: t('tutorialStartBtn', lang),
      variant: 'coral',
      fontSize: 44,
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
    let targetCardY = 320;

    if (this.tutorialStep === 'move') {
      this.tutorialStepBadgeText.setText('1 / 4');
      this.tutorialBodyText.setText(t('tutorialStepMove', lang));
      this.tutorialStartBtn?.setVisible(false);
      targetCardY = 320;
    } else if (this.tutorialStep === 'board') {
      this.tutorialStepBadgeText.setText('2 / 4');
      this.tutorialBodyText.setText(t('tutorialStepBoard', lang));
      this.tutorialStartBtn?.setVisible(false);
      targetCardY = 320;
    } else if (this.tutorialStep === 'deliver') {
      this.tutorialStepBadgeText.setText('3 / 4');
      this.tutorialBodyText.setText(t('tutorialStepDeliver', lang));
      this.tutorialStartBtn?.setVisible(false);
      targetCardY = 1480;
    } else if (this.tutorialStep === 'patience') {
      this.tutorialStepBadgeText.setText('4 / 4');
      this.tutorialBodyText.setText(t('tutorialStepPatience', lang));
      this.tutorialStartBtn?.setVisible(true);
      targetCardY = 440;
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
}
