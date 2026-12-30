import Phaser from 'phaser';
import {
  BALANCE,
  LAYOUT,
  PALETTE,
  floorIndexToY,
  yToNearestFloorIndex,
} from '../config/gameConfig';
import { ElevatorSim, type Passenger } from '../core/ElevatorSim';
import { BuildingRenderer } from '../game/BuildingRenderer';
import { mountIllustratedCafeRoom, type AnimatedCafeRoom } from '../game/CafeRoomShowcase';
import { charTextureKey } from '../game/AssetLoader';
import { createKenneyButton, createModalCard, createRoundIconButton } from '../game/UIComponents';
import { openSettingsOverlay } from '../game/SettingsOverlay';
import { soundFX } from '../game/SoundFX';
import { saveManager } from '../state/saveManager';
import { formatNumber, t } from '../i18n/translations';

interface PassengerVisual {
  passengerId: number;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Sprite;
  badgeBg: Phaser.GameObjects.Graphics;
  badgeText: Phaser.GameObjects.Text;
  patienceBg: Phaser.GameObjects.Graphics;
  patienceFill: Phaser.GameObjects.Graphics;
  inCab: boolean;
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
  private cafePreviewRoom!: AnimatedCafeRoom;
  private mode: 'standard' | 'daily' = 'standard';

  private passengerVisuals = new Map<number, PassengerVisual>();
  private floorPassengerLayer!: Phaser.GameObjects.Container;
  private fxLayer!: Phaser.GameObjects.Container;

  // HUD elements
  private coinsText!: Phaser.GameObjects.Text;
  private comboContainer!: Phaser.GameObjects.Container;
  private comboText!: Phaser.GameObjects.Text;
  private comboBarFill!: Phaser.GameObjects.Graphics;
  private strikeIcons: Phaser.GameObjects.Arc[] = [];
  private strikeCrosses: Phaser.GameObjects.Text[] = [];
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

  public create(): void {
    this.passengerVisuals.clear();
    this.overlayObjects = [];
    this.modalOpen = false;
    this.displayedCoins = 0;

    const rng = this.mode === 'daily' ? createDailyRng() : Math.random;
    this.sim = new ElevatorSim({
      floorCount: BALANCE.startFloors,
      rng,
      autoSpawn: true,
    });

    // Spawn 2 initial passengers immediately so the building feels alive right away
    this.sim.spawnPassenger({ originFloor: 1, destFloor: 4, side: 'left' });
    this.sim.spawnPassenger({ originFloor: 3, destFloor: 0, side: 'right' });

    // Building & layers
    this.building = new BuildingRenderer(this, this.sim.floorCount);
    const f1Bottom = floorIndexToY(0, this.sim.floorCount);
    const f1Top = f1Bottom - LAYOUT.floorHeight + 10;
    const leftRoomX = LAYOUT.buildingLeft + 12;
    const leftRoomW = LAYOUT.shaftCenterX - LAYOUT.shaftWidth / 2 - leftRoomX - 10;
    this.cafePreviewRoom = mountIllustratedCafeRoom(
      this,
      leftRoomX,
      f1Top,
      leftRoomW,
      LAYOUT.floorHeight - 22,
      14,
      24,
    );

    this.floorPassengerLayer = this.add.container(0, 0).setDepth(22);
    this.fxLayer = this.add.container(0, 0).setDepth(80);

    // Sync initial spawned passengers to visuals
    this.sim.drainEvents();
    for (const p of this.sim.passengers) {
      this.createPassengerVisual(p);
    }

    this.createHUD();
    this.createBottomControlBar();
    this.setupControls();
  }

  private createHUD(): void {
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';

    // Top HUD bar
    const hudBg = this.add.graphics().setDepth(90);
    hudBg.fillStyle(PALETTE.navy, 0.98);
    hudBg.fillRect(0, 0, LAYOUT.width, LAYOUT.hudHeight);
    hudBg.fillStyle(PALETTE.gold, 1);
    hudBg.fillRect(0, LAYOUT.hudHeight - 6, LAYOUT.width, 6);

    // Coins pill
    const coinsX = isRtl ? 865 : 215;
    const coinsPill = this.add.graphics().setDepth(91);
    coinsPill.fillStyle(PALETTE.cream, 1);
    coinsPill.fillRoundedRect(coinsX - 165, 24, 330, 88, 28);
    coinsPill.lineStyle(5, PALETTE.gold, 1);
    coinsPill.strokeRoundedRect(coinsX - 165, 24, 330, 88, 28);

    this.add
      .image(coinsX - 115, 68, 'ui_star_yellow')
      .setScale(0.6)
      .setDepth(92);

    this.coinsText = this.add
      .text(coinsX + 24, 68, '0', {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '46px',
        fontStyle: '800',
        color: PALETTE.navyHex,
      })
      .setOrigin(0.5)
      .setDepth(92);

    // Strikes indicator
    const strikesCenterX = 540;
    this.strikeIcons = [];
    this.strikeCrosses = [];
    for (let i = 0; i < BALANCE.maxStrikes; i++) {
      const sx = strikesCenterX + (i - 1) * 74;
      const circle = this.add
        .circle(sx, 62, 28, PALETTE.teal, 1)
        .setStrokeStyle(5, PALETTE.cream, 1)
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

    // Combo badge (sits right under strikes when active)
    this.comboContainer = this.add.container(strikesCenterX, 118).setDepth(94).setVisible(false);
    const comboBg = this.add.graphics();
    comboBg.fillStyle(PALETTE.coral, 1);
    comboBg.fillRoundedRect(-96, -22, 192, 44, 18);
    comboBg.lineStyle(3, PALETTE.cream, 1);
    comboBg.strokeRoundedRect(-96, -22, 192, 44, 18);
    this.comboBarFill = this.add.graphics();
    this.comboText = this.add
      .text(0, -3, 'x2', {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '28px',
        fontStyle: '800',
        color: PALETTE.creamHex,
      })
      .setOrigin(0.5);
    this.comboContainer.add([comboBg, this.comboBarFill, this.comboText]);

    // Pause button (top corner)
    const pauseX = isRtl ? 96 : 984;
    const pauseBtn = createRoundIconButton(this, pauseX, 68, 106, 'gold', '❚❚', () => {
      if (!this.modalOpen && !this.sim.isGameOver) {
        this.openPauseMenu();
      }
    });
    pauseBtn.setDepth(95);

    // Daily badge if in daily mode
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

  private createBottomControlBar(): void {
    const barY = 1858;
    const spacing = 176;
    const startX = 540 - ((this.sim.floorCount - 1) * spacing) / 2;

    for (let f = 0; f < this.sim.floorCount; f++) {
      const bx = startX + f * spacing;
      const btn = createRoundIconButton(this, bx, barY, 102, 'navy', `${f + 1}`, () => {
        if (!this.modalOpen && !this.sim.isGameOver) {
          this.sim.setTargetFloor(f);
        }
      });
      btn.setDepth(92);
    }

    (window as unknown as { __SCENE_READY__?: string }).__SCENE_READY__ = 'GameScene';
  }

  private setupControls(): void {
    // Pointer: vertical drag anywhere OR tap a floor
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.modalOpen || this.sim.isGameOver) return;
      if (pointer.y < LAYOUT.hudHeight || pointer.y > LAYOUT.groundY + 10) return;
      this.pointerActive = true;
      this.dragMoved = false;
      this.pointerDownY = pointer.y;
      this.lastPointerY = pointer.y;
    });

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
        // Tap a floor to send elevator there
        const tappedFloor = yToNearestFloorIndex(pointer.y + LAYOUT.floorHeight * 0.45, this.sim.floorCount);
        this.sim.setTargetFloor(tappedFloor);
        this.flashFloorTap(tappedFloor);
      }
      this.dragMoved = false;
    };

    this.input.on('pointerup', handleRelease);
    this.input.on('pointerupoutside', handleRelease);

    // Keyboard controls: Up/Down, 1..5, Esc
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
        0.18,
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
    this.cafePreviewRoom.update(dt);

    // Process simulation events
    const events = this.sim.drainEvents();
    for (const ev of events) {
      this.handleSimEvent(ev);
    }

    // Update building & elevator cab visuals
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

    // Sync passenger positions & patience bars
    this.syncPassengerVisuals();

    // Update HUD
    this.updateHUD();
  }

  private handleSimEvent(ev: ReturnType<ElevatorSim['drainEvents']>[number]): void {
    const reducedMotion = saveManager.get().settings.reducedMotion;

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
        break;
      case 'passenger_boarded':
        this.movePassengerToCab(ev.passenger);
        break;
      case 'passenger_delivered':
        soundFX.coinDelivered(ev.combo);
        this.animatePassengerDelivery(ev.passenger, ev.floor, ev.coinsEarned, ev.fastBonus, ev.combo);
        break;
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
      case 'capacity_full': {
        const lang = saveManager.get().settings.language;
        this.spawnFloatingText(
          LAYOUT.shaftCenterX,
          floorIndexToY(ev.floor) - LAYOUT.cabHeight - 40,
          t('capacityFull', lang),
          PALETTE.coralHex,
          34,
        );
        break;
      }
      case 'game_over': {
        const { isNewBest } = saveManager.recordRun(ev.score, ev.delivered);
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
    const y = floorIndexToY(p.originFloor, this.sim.floorCount) - 18;
    const shaftHalf = LAYOUT.shaftWidth / 2;
    const x =
      p.side === 'left'
        ? LAYOUT.shaftCenterX - shaftHalf - 76 - slot * 82
        : LAYOUT.shaftCenterX + shaftHalf + 76 + slot * 82;
    return { x, y };
  }

  private createPassengerVisual(p: Passenger): void {
    const pos = this.getWaitingPosition(p);
    const container = this.add.container(pos.x, pos.y);

    const sprite = this.add
      .sprite(0, 0, charTextureKey(p.spriteId, 'idle'))
      .setOrigin(0.5, 1)
      .setScale(0.95)
      .setTint(p.tint)
      .setFlipX(p.side === 'right');

    // Bigger, clearer speech-pill destination bubble above head
    const badgeBg = this.add.graphics();
    badgeBg.fillStyle(PALETTE.cream, 1);
    badgeBg.fillTriangle(-11, -242, 11, -242, 0, -226);
    badgeBg.fillRoundedRect(-40, -304, 80, 64, 18);
    badgeBg.lineStyle(5, PALETTE.navy, 1);
    badgeBg.strokeRoundedRect(-40, -304, 80, 64, 18);
    badgeBg.fillStyle(PALETTE.gold, 1);
    badgeBg.fillCircle(0, -272, 23);
    badgeBg.lineStyle(3, PALETTE.navy, 1);
    badgeBg.strokeCircle(0, -272, 23);

    const badgeText = this.add
      .text(0, -272, `${p.destFloor + 1}`, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '34px',
        fontStyle: '800',
        color: PALETTE.navyHex,
      })
      .setOrigin(0.5);

    const patienceBg = this.add.graphics();
    const patienceFill = this.add.graphics();

    container.add([sprite, badgeBg, badgeText, patienceBg, patienceFill]);
    this.floorPassengerLayer.add(container);

    // Pop-in entrance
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
      sprite,
      badgeBg,
      badgeText,
      patienceBg,
      patienceFill,
      inCab: false,
    });
  }

  private movePassengerToCab(p: Passenger): void {
    const vis = this.passengerVisuals.get(p.id);
    if (!vis) return;
    vis.inCab = true;

    // Reparent into elevator cab passenger layer
    this.floorPassengerLayer.remove(vis.container, false);
    this.building.getCabPassengerLayer().add(vis.container);

    const aboard = this.sim.getAboardPassengers();
    const idx = Math.max(0, aboard.findIndex((item) => item.id === p.id));
    const slotOffsets = [-64, -22, 22, 64];
    const targetX = slotOffsets[idx % slotOffsets.length];

    // Play quick walk animation into cab slot
    vis.sprite.setScale(0.74);
    vis.sprite.play(`anim_${p.spriteId}_walk`);
    vis.container.setPosition(p.side === 'left' ? -110 : 110, -14);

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

  private animatePassengerDelivery(
    p: Passenger,
    floor: number,
    coinsEarned: number,
    fastBonus: boolean,
    combo: number,
  ): void {
    const vis = this.passengerVisuals.get(p.id);
    if (vis) {
      vis.container.destroy();
      this.passengerVisuals.delete(p.id);
    }

    // Spawn walking-out cheering ghost sprite on the destination floor
    const y = floorIndexToY(floor, this.sim.floorCount) - 18;
    const exitDir = p.side === 'left' ? -1 : 1;
    const startX = LAYOUT.shaftCenterX + exitDir * 60;
    const endX = LAYOUT.shaftCenterX + exitDir * 240;

    const sp = this.add
      .sprite(startX, y, charTextureKey(p.spriteId, 'cheer0'))
      .setOrigin(0.5, 1)
      .setScale(0.68)
      .setTint(p.tint)
      .setFlipX(exitDir < 0)
      .setDepth(24);
    sp.play(`anim_${p.spriteId}_cheer`);

    // Emotion bubble ("★" / "♥")
    const bubble = this.add
      .text(startX, y - 190, fastBonus ? '★!' : '♥', {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '40px',
        fontStyle: '800',
        color: PALETTE.goldHex,
        stroke: PALETTE.navyHex,
        strokeThickness: 6,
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

    // Flying coin star toward HUD
    const lang = saveManager.get().settings.language;
    const hudCoinX = lang === 'ar' ? 750 : 100;
    const coin = this.add
      .image(LAYOUT.shaftCenterX, y - 110, 'ui_star_yellow')
      .setScale(0.55)
      .setDepth(96);
    this.tweens.add({
      targets: coin,
      x: hudCoinX,
      y: 82,
      scaleX: 0.35,
      scaleY: 0.35,
      duration: 520,
      ease: 'Cubic.easeIn',
      onComplete: () => coin.destroy(),
    });

    // Floating coins + combo text
    const label = combo > 1 ? `+${coinsEarned}  x${combo}!` : `+${coinsEarned}`;
    this.spawnFloatingText(
      LAYOUT.shaftCenterX,
      y - 160,
      label,
      combo > 1 ? PALETTE.goldHex : PALETTE.creamHex,
      combo > 1 ? 46 : 38,
    );
  }

  private animatePassengerAngryLeave(p: Passenger): void {
    const vis = this.passengerVisuals.get(p.id);
    let x: number = LAYOUT.shaftCenterX;
    let y: number = floorIndexToY(p.originFloor, this.sim.floorCount) - 18;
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
      .setScale(0.68)
      .setTint(0xff9999)
      .setDepth(25);

    this.spawnFloatingText(x, y - 180, '💢 -1', PALETTE.coralHex, 42);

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
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: `${fontSize}px`,
        fontStyle: '800',
        color,
        stroke: PALETTE.navyHex,
        strokeThickness: 8,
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
    const slotOffsets = [-68, -22, 24, 70];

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

      // Update chunky high-contrast patience bar
      const ratio = Math.max(0, Math.min(1, p.patience / p.maxPatience));
      const barW = 86;
      const barH = 16;
      const barY = vis.inCab ? -188 : -224;

      vis.badgeBg.setY(vis.inCab ? 54 : 0);
      vis.badgeText.setY(vis.inCab ? -218 : -272);

      vis.patienceBg.clear();
      vis.patienceBg.fillStyle(PALETTE.navy, 0.96);
      vis.patienceBg.fillRoundedRect(-barW / 2 - 4, barY - 4, barW + 8, barH + 8, 9);

      const barColor =
        ratio > 0.5 ? PALETTE.teal : ratio > 0.25 ? PALETTE.gold : PALETTE.coral;
      vis.patienceFill.clear();
      vis.patienceFill.fillStyle(barColor, 1);
      vis.patienceFill.fillRoundedRect(-barW / 2, barY, Math.max(8, barW * ratio), barH, 7);
    }
  }

  private updateHUD(): void {
    // Smooth counting coins in HUD
    if (this.displayedCoins < this.sim.score) {
      this.displayedCoins = Math.min(
        this.sim.score,
        this.displayedCoins + Math.max(1, Math.ceil((this.sim.score - this.displayedCoins) * 0.2)),
      );
      this.coinsText.setText(formatNumber(this.displayedCoins));
    }

    // Combo indicator
    if (this.sim.combo > 1 && this.sim.comboTimer > 0) {
      this.comboContainer.setVisible(true);
      const lang = saveManager.get().settings.language;
      this.comboText.setText(`${t('combo', lang)} x${this.sim.combo}`);
      const ratio = Math.max(0, Math.min(1, this.sim.comboTimer / BALANCE.comboWindowSec));
      this.comboBarFill.clear();
      this.comboBarFill.fillStyle(PALETTE.gold, 1);
      this.comboBarFill.fillRoundedRect(-84, 14, 168 * ratio, 6, 3);
    } else {
      this.comboContainer.setVisible(false);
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
      variant: 'yellow',
      fontSize: 44,
      onClick: () => {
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
      variant: 'blue',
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
      variant: 'grey',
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
      variant: 'blue',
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
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '36px',
          fontStyle: '800',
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
        fontStyle: '700',
        color: PALETTE.darkText,
        rtl: lang === 'ar',
      })
      .setOrigin(0.5);

    const scoreValue = this.add
      .text(0, -140, '0', {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '84px',
        fontStyle: '800',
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
        -20,
        `${t('bestScore', lang)}: ${formatNumber(save.bestScore)}\n${t('delivered', lang)}: ${formatNumber(delivered)}`,
        {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '36px',
          fontStyle: '700',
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
      variant: 'yellow',
      fontSize: 44,
      onClick: () => this.scene.restart({ mode: this.mode }),
    });

    const homeBtn = createKenneyButton(this, {
      x: 0,
      y: 315,
      width: 560,
      height: 124,
      label: t('home', lang),
      variant: 'blue',
      fontSize: 40,
      onClick: () => this.scene.start('MainMenuScene'),
    });

    panel.add([scoreLabel, scoreValue, statsText, againBtn, homeBtn]);
  }
}
