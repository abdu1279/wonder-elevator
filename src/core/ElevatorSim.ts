import {
  BALANCE,
  LAYOUT,
  PASSENGER_ORDER,
  PASSENGER_VISUALS,
  POWER_UPS,
  RUN_UPGRADES,
  floorIndexToY,
  getUnlockedPassengerTypes,
  yToNearestFloorIndex,
  type BossType,
  type CharacterSpriteId,
  type LevelDef,
  type PassengerType,
  type PowerUpId,
  type RandomEventType,
  type RunUpgradeId,
} from '../config/gameConfig';

export type DoorState = 'closed' | 'opening' | 'open' | 'closing';

export type PassengerState = 'waiting' | 'boarding' | 'aboard';

export interface Passenger {
  id: number;
  type: PassengerType;
  spriteId: CharacterSpriteId;
  tint: number;
  originFloor: number;
  destFloor: number;
  side: 'left' | 'right';
  state: PassengerState;
  patience: number;
  maxPatience: number;
  spaces: number;
  spawnOrder: number;
  /** Shy Genie: true when he boarded an empty cabin, preventing others from boarding until he leaves */
  genieLockedCab?: boolean;
  /** Grandma: remaining slow boarding delay in seconds */
  boardingTimer?: number;
  /** Balloon Kid: extra floor button pressed upon boarding */
  pressedExtraFloor?: number;
  /** Chef: true if a hard stop ruined the cake */
  cakeRuined?: boolean;
  genieVipBonus?: boolean;
  onionGiantChaos?: boolean;
}

export interface ActiveEventState {
  type: RandomEventType;
  phase: 'warning' | 'active';
  timer: number;
  duration: number;
  partyFloor?: number;
}

export type SimEvent =
  | { type: 'elevator_arrived'; floor: number; impactSpeed: number }
  | { type: 'doors_opening'; floor: number }
  | { type: 'doors_closing'; floor: number }
  | { type: 'passenger_spawned'; passenger: Passenger; isNewType: boolean }
  | { type: 'passenger_boarded'; passenger: Passenger; floor: number }
  | {
      type: 'passenger_delivered';
      passenger: Passenger;
      floor: number;
      coinsEarned: number;
      fastBonus: boolean;
      combo: number;
      partyBonus: boolean;
    }
  | { type: 'passenger_angry_leave'; passenger: Passenger; strikes: number }
  | { type: 'genie_cabin_locked'; genie: Passenger; floor: number }
  | { type: 'egg_broken'; passenger: Passenger; floor: number; penalty: number }
  | { type: 'chef_cake_ruined'; passenger: Passenger; floor: number; penalty: number }
  | { type: 'balloon_kid_pressed_floor'; passenger: Passenger; floor: number }
  | { type: 'diver_wet_slide'; floor: number; slidePx: number }
  | { type: 'thief_stole'; passenger: Passenger; floor: number; amount: number }
  | { type: 'thief_blocked'; thief: Passenger; policeman: Passenger; floor: number }
  | { type: 'capacity_full'; floor: number }
  | { type: 'event_warning'; eventType: RandomEventType; partyFloor?: number; warningSec: number }
  | { type: 'event_started'; eventType: RandomEventType; partyFloor?: number; durationSec: number }
  | { type: 'event_ended'; eventType: RandomEventType }
  | { type: 'powerup_activated'; id: PowerUpId }
  | { type: 'upgrade_choice_ready'; choices: RunUpgradeId[]; milestone: number }
  | { type: 'passenger_combo'; comboId: 'genie_vip' | 'onion_giant'; floor: number }
  | { type: 'boss_started'; boss: BossType }
  | { type: 'sheep_caught'; floor: number; bonus: number }
  | { type: 'level_complete'; level: number; stars: number; score: number; delivered: number }
  | { type: 'game_over'; score: number; delivered: number; reason?: 'strikes' | 'time_up' };

const RESIDENT_SPRITES: CharacterSpriteId[] = [
  'malePerson',
  'femalePerson',
  'maleAdventurer',
  'femaleAdventurer',
];

export interface SimOptions {
  floorCount?: number;
  rng?: () => number;
  autoSpawn?: boolean;
  autoEvents?: boolean;
  tutorialMode?: boolean;
  seenTypes?: PassengerType[];
  levelDef?: LevelDef;
  /** Lifetime score used to determine unlocked passengers (starts at 0 -> Resident only). */
  lifetimeScore?: number;
  /** Optional explicit override of unlocked passenger types (useful for tests/tutorials). */
  unlockedTypes?: PassengerType[];
}

export class ElevatorSim {
  public readonly floorCount: number;
  private readonly rng: () => number;
  public autoSpawn: boolean;
  public autoEvents: boolean;
  public tutorialMode: boolean;
  public readonly levelDef?: LevelDef;
  private readonly baseLifetimeScore: number;
  private readonly unlockedTypesOverride?: PassengerType[];

  // Elevator physical state
  public elevatorY: number;
  public velocityY = 0;
  public targetFloor = 0;
  public currentFloor = 0;
  private lastPassedFloor = 0;
  public doorState: DoorState = 'open';
  public doorProgress = 1; // 0 = closed, 1 = open
  public doorOpenHoldTimer = 0;
  public isDragging = false;
  public dragTargetY: number | null = null;
  public cableSwing = 0;
  public cableSwingVel = 0;
  private lastPeakSpeed = 0;
  private lastTravelDir = 0;

  // Diver wet-cabin slide state
  public slideTimer = 0;
  private slideOriginY = 0;
  private slidePeakOffset = 0;
  private slideTargetFloor = 0;
  private slideImpactSpeed = 0;

  // Balloon Kid forced stop floor (elevator MUST stop here before other floors)
  public forcedStopFloor: number | null = null;

  // Run state
  public elapsedSec = 0;
  public levelTimeRemaining: number | null = null;
  public score = 0;
  public deliveredCount = 0;
  public strikes = 0;
  public combo = 0;
  public comboTimer = 0;
  public isGameOver = false;
  public isLevelComplete = false;
  public isPaused = false;

  // Boss moments (every 10 levels)
  public bossTriggered = false;
  public runawaySheepFloor: number | null = null;
  private sheepHopTimer = 0;

  // In-run Power-Ups & 1-of-3 Run Upgrades
  public maxCapacity: number = BALANCE.capacity;
  public turboTimer = 0;
  public calmMusicTimer = 0;
  public runSpeedMult = 1.0;
  public runPatienceDrainMult = 1.0;
  public runBonusCoins = 0;
  public runVipChanceBonus = 0;
  public hasSoftBrakes = false;
  public appliedUpgrades: RunUpgradeId[] = [];
  private nextUpgradeMilestone = 10;

  // Passengers & progressive introduction
  private nextPassengerId = 1;
  private nextSpawnOrder = 1;
  private spawnTimer: number = BALANCE.initialSpawnDelaySec;
  public passengers: Passenger[] = [];
  public seenTypes: Set<PassengerType>;
  private lastSpawnedType: PassengerType | null = null;
  private lastSpecialType: PassengerType | null = null;

  // Random events
  public activeEvent: ActiveEventState | null = null;
  private nextEventTimer: number = BALANCE.eventFirstDelaySec;

  // Pending event queue consumed by the renderer/audio layer
  private events: SimEvent[] = [];

  constructor(options: SimOptions = {}) {
    this.floorCount = Math.max(
      BALANCE.startFloors,
      Math.min(BALANCE.maxFloors, options.floorCount ?? options.levelDef?.floorCount ?? BALANCE.startFloors),
    );
    this.rng = options.rng ?? Math.random;
    this.autoSpawn = options.autoSpawn ?? true;
    this.autoEvents = options.autoEvents ?? true;
    this.tutorialMode = options.tutorialMode ?? false;
    this.levelDef = options.levelDef;
    this.baseLifetimeScore = Math.max(0, options.lifetimeScore ?? 0);
    this.unlockedTypesOverride = options.unlockedTypes;
    this.seenTypes = new Set<PassengerType>(options.seenTypes ?? ['resident']);
    this.elevatorY = floorIndexToY(0, this.floorCount);
    if (this.levelDef?.timeLimitSec) {
      this.levelTimeRemaining = this.levelDef.timeLimitSec;
    }
  }

  public drainEvents(): SimEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  public isCabinWet(): boolean {
    return this.passengers.some((p) => p.state === 'aboard' && p.type === 'diver');
  }

  public isCabinLockedByGenie(): Passenger | null {
    return (
      this.passengers.find(
        (p) => p.state === 'aboard' && p.type === 'shy_genie' && p.genieLockedCab === true,
      ) ?? null
    );
  }

  public getUsedCapacity(): number {
    let used = 0;
    for (const p of this.passengers) {
      if (p.state === 'aboard' || p.state === 'boarding') {
        used += p.spaces;
      }
    }
    return used;
  }

  public getRemainingCapacity(): number {
    return Math.max(0, this.maxCapacity - this.getUsedCapacity());
  }

  public buyPowerUp(id: PowerUpId): boolean {
    if (this.isGameOver || this.tutorialMode) return false;
    const def = POWER_UPS[id];
    if (!def || this.score < def.cost) return false;
    if (id === 'bigger_cabin' && this.maxCapacity >= 8) return false;
    if (id === 'remove_strike' && this.strikes <= 0) return false;

    this.score -= def.cost;
    if (id === 'turbo_motor') {
      this.turboTimer = Math.max(this.turboTimer, def.durationSec);
    } else if (id === 'calm_music') {
      this.calmMusicTimer = Math.max(this.calmMusicTimer, def.durationSec);
    } else if (id === 'bigger_cabin') {
      this.maxCapacity = Math.min(8, this.maxCapacity + 2);
    } else if (id === 'remove_strike') {
      this.strikes = Math.max(0, this.strikes - 1);
    }

    this.events.push({ type: 'powerup_activated', id });
    return true;
  }

  public applyRunUpgrade(id: RunUpgradeId): void {
    this.appliedUpgrades.push(id);
    switch (id) {
      case 'speed_boost':
        this.runSpeedMult += 0.25;
        break;
      case 'patience_boost':
        this.runPatienceDrainMult *= 0.72;
        break;
      case 'coin_magnet':
        this.runBonusCoins += 3;
        break;
      case 'extra_space':
        this.maxCapacity = Math.min(8, this.maxCapacity + 1);
        break;
      case 'vip_charm':
        this.runVipChanceBonus += 0.04;
        break;
      case 'soft_brakes':
        this.hasSoftBrakes = true;
        break;
    }
  }

  public getWaitingOnFloor(floor: number): Passenger[] {
    return this.passengers
      .filter((p) => (p.state === 'waiting' || p.state === 'boarding') && p.originFloor === floor)
      .sort((a, b) => a.spawnOrder - b.spawnOrder);
  }

  public getAboardPassengers(): Passenger[] {
    return this.passengers.filter((p) => p.state === 'aboard');
  }

  public getUnlockedPassengerTypes(): PassengerType[] {
    if (this.unlockedTypesOverride) {
      return [...this.unlockedTypesOverride];
    }
    return getUnlockedPassengerTypes(this.baseLifetimeScore + this.score);
  }

  public getCurrentPatienceDuration(type: PassengerType = 'resident'): number {
    const levelMult = this.levelDef?.patienceMult ?? 1.0;
    const minutes = this.elapsedSec / 60;
    if (type === 'vip') {
      return Math.max(BALANCE.patienceMinSec, (BALANCE.vipPatienceSec - minutes * 0.8) * levelMult);
    }
    if (type === 'grandma') {
      return Math.max(BALANCE.patienceMinSec + 8, (BALANCE.grandmaPatienceSec - minutes * 1.4) * levelMult);
    }
    if (type === 'delivery_man') {
      return Math.max(BALANCE.patienceMinSec, (BALANCE.deliveryManPatienceSec - minutes * 1.0) * levelMult);
    }
    return Math.max(
      BALANCE.patienceMinSec,
      (BALANCE.patienceStartSec - minutes * BALANCE.patienceDecayPerMin) * levelMult,
    );
  }

  public getCurrentSpawnInterval(): number {
    const t = Math.min(1, this.elapsedSec / BALANCE.spawnRampDurationSec);
    const base = BALANCE.spawnStartSec - t * (BALANCE.spawnStartSec - BALANCE.spawnMinSec);
    return Math.max(1.5, base * (this.levelDef?.spawnMult ?? 1.0));
  }

  public triggerBossMoment(bossOverride?: BossType): void {
    const boss = bossOverride ?? this.levelDef?.boss;
    if (!boss || this.bossTriggered) return;
    this.bossTriggered = true;
    this.events.push({ type: 'boss_started', boss });

    if (boss === 'wedding_party') {
      this.spawnPassenger({ type: 'vip', originFloor: 0, destFloor: this.floorCount - 1 });
      this.spawnPassenger({ type: 'resident', originFloor: 1, destFloor: this.floorCount - 1 });
      this.spawnPassenger({ type: 'resident', originFloor: 2, destFloor: this.floorCount - 1 });
    } else if (boss === 'moving_day') {
      this.spawnPassenger({ type: 'giant', originFloor: 0, destFloor: Math.min(this.floorCount - 1, 3) });
      this.spawnPassenger({ type: 'giant', originFloor: 1, destFloor: this.floorCount - 1 });
    } else if (boss === 'runaway_sheep') {
      this.runawaySheepFloor = Math.min(
        this.floorCount - 1,
        Math.max(1, Math.floor(this.rng() * this.floorCount)),
      );
      this.sheepHopTimer = 7.0;
    }
  }

  public getDayProgress(): number {
    return (this.elapsedSec % BALANCE.dayCycleSec) / BALANCE.dayCycleSec;
  }

  public setTargetFloor(floor: number): void {
    if (this.isGameOver) return;
    // Balloon Kid rule: if he pressed an extra floor, elevator MUST stop there first!
    const requested = this.forcedStopFloor !== null ? this.forcedStopFloor : floor;
    const clamped = Math.max(0, Math.min(this.floorCount - 1, requested));
    if (clamped === this.targetFloor && !this.isDragging) {
      const targetY = floorIndexToY(clamped, this.floorCount);
      if (
        Math.abs(this.elevatorY - targetY) <= BALANCE.elevatorSnapThresholdPx &&
        this.doorState === 'closed' &&
        this.slideTimer <= 0
      ) {
        this.doorState = 'opening';
        this.events.push({ type: 'doors_opening', floor: clamped });
      }
      return;
    }
    this.targetFloor = clamped;
    this.isDragging = false;
    this.dragTargetY = null;
    if (this.doorState === 'open' || this.doorState === 'opening') {
      this.cancelSlowBoardingOnCurrentFloor();
      this.doorState = 'closing';
      this.events.push({ type: 'doors_closing', floor: this.currentFloor });
    }
  }

  private cancelSlowBoardingOnCurrentFloor(): void {
    for (const p of this.passengers) {
      if (p.state === 'boarding' && p.originFloor === this.currentFloor) {
        p.state = 'waiting';
        p.boardingTimer = undefined;
      }
    }
  }

  public moveFloorDelta(delta: number): void {
    const base = this.isDragging
      ? yToNearestFloorIndex(this.elevatorY, this.floorCount)
      : this.targetFloor;
    this.setTargetFloor(base + delta);
  }

  public beginDrag(initialTargetY?: number): void {
    if (this.isGameOver) return;
    this.isDragging = true;
    this.dragTargetY = initialTargetY ?? this.elevatorY;
    if (this.doorState === 'open' || this.doorState === 'opening') {
      this.cancelSlowBoardingOnCurrentFloor();
      this.doorState = 'closing';
      this.events.push({ type: 'doors_closing', floor: this.currentFloor });
    }
  }

  public updateDragDelta(deltaY: number): void {
    if (!this.isDragging || this.isGameOver) return;
    const minY = floorIndexToY(this.floorCount - 1, this.floorCount);
    const maxY = floorIndexToY(0, this.floorCount);
    const current = this.dragTargetY ?? this.elevatorY;
    const slowMult =
      this.activeEvent?.type === 'stuck_button' && this.activeEvent.phase === 'active'
        ? BALANCE.stuckButtonSpeedMult
        : 1.0;
    this.dragTargetY = Math.max(
      minY,
      Math.min(maxY, current + deltaY * BALANCE.dragSensitivity * slowMult),
    );
  }

  public endDrag(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    const snapFloor =
      this.forcedStopFloor !== null
        ? this.forcedStopFloor
        : yToNearestFloorIndex(this.dragTargetY ?? this.elevatorY, this.floorCount);
    this.dragTargetY = null;
    this.targetFloor = snapFloor;
  }

  public triggerRandomEvent(eventType?: RandomEventType, partyFloorOverride?: number): void {
    if (this.activeEvent || this.isGameOver) return;
    const types: RandomEventType[] = ['power_cut', 'party_floor', 'stuck_button'];
    const chosen = eventType ?? types[Math.floor(this.rng() * types.length)];
    const partyFloor =
      chosen === 'party_floor'
        ? (partyFloorOverride ?? Math.floor(this.rng() * this.floorCount))
        : undefined;
    const duration =
      chosen === 'power_cut'
        ? BALANCE.powerCutDurationSec
        : chosen === 'party_floor'
          ? BALANCE.partyFloorDurationSec
          : BALANCE.stuckButtonDurationSec;

    this.activeEvent = {
      type: chosen,
      phase: 'warning',
      timer: BALANCE.eventWarningSec,
      duration,
      partyFloor,
    };

    this.events.push({
      type: 'event_warning',
      eventType: chosen,
      partyFloor,
      warningSec: BALANCE.eventWarningSec,
    });
  }

  private hasActiveVip(): boolean {
    return this.passengers.some((p) => p.type === 'vip');
  }

  private pickNextPassengerType(): PassengerType {
    const unlocked = this.getUnlockedPassengerTypes();
    if (unlocked.length <= 1) return 'resident';

    // Prioritize introducing an unseen unlocked passenger type one at a time
    // (while still respecting VIP max-1 & no-repeat rules).
    for (const type of unlocked) {
      if (!this.seenTypes.has(type)) {
        if (type === 'vip' && (this.hasActiveVip() || this.lastSpecialType === 'vip')) {
          continue;
        }
        if (type !== 'resident' && type === this.lastSpecialType) {
          continue;
        }
        return type;
      }
    }

    // Rare VIP roll (~5%): only 1 active at a time, never two in a row.
    const canSpawnVip =
      unlocked.includes('vip') &&
      !this.hasActiveVip() &&
      this.lastSpawnedType !== 'vip' &&
      this.lastSpecialType !== 'vip';
    if (canSpawnVip && this.rng() < BALANCE.vipChance + this.runVipChanceBonus) {
      return 'vip';
    }

    // 48% resident, 52% non-VIP special passenger (never same special twice in a row)
    if (this.rng() < 0.48) return 'resident';

    const nonVipSpecials = unlocked.filter((t) => t !== 'resident' && t !== 'vip');
    if (nonVipSpecials.length === 0) return 'resident';

    const filtered = nonVipSpecials.filter((t) => t !== this.lastSpecialType);
    if (filtered.length > 0) {
      return filtered[Math.floor(this.rng() * filtered.length)];
    }
    // Only 1 non-VIP special unlocked: ensure we never spawn it back-to-back
    if (this.lastSpawnedType === nonVipSpecials[0]) {
      return 'resident';
    }
    return nonVipSpecials[0];
  }

  public spawnPassenger(options?: {
    type?: PassengerType;
    originFloor?: number;
    destFloor?: number;
    side?: 'left' | 'right';
    patience?: number;
  }): Passenger | null {
    const type: PassengerType = options?.type ?? this.pickNextPassengerType();

    let originFloor = options?.originFloor;
    if (originFloor === undefined) {
      const candidates: number[] = [];
      for (let f = 0; f < this.floorCount; f++) {
        if (this.getWaitingOnFloor(f).length < BALANCE.maxWaitingPerFloor) {
          candidates.push(f);
        }
      }
      if (candidates.length === 0) return null;
      // Astronaut prefers starting from lower/middle floors so he travels to high floors
      if (type === 'astronaut') {
        const lower = candidates.filter((f) => f < Math.ceil(this.floorCount * 0.6));
        const pool = lower.length > 0 ? lower : candidates;
        originFloor = pool[Math.floor(this.rng() * pool.length)];
      } else {
        originFloor = candidates[Math.floor(this.rng() * candidates.length)];
      }
    }

    let destFloor = options?.destFloor;
    if (destFloor === undefined || destFloor === originFloor) {
      const destCandidates: number[] = [];
      if (type === 'astronaut') {
        // Astronaut ONLY goes to high floors (top 40% of building, at least top 2 floors)
        const minHigh = Math.min(this.floorCount - 2, Math.max(1, Math.ceil(this.floorCount * 0.6)));
        for (let f = minHigh; f < this.floorCount; f++) {
          if (f !== originFloor) destCandidates.push(f);
        }
      }
      if (destCandidates.length === 0) {
        for (let f = 0; f < this.floorCount; f++) {
          if (f !== originFloor) destCandidates.push(f);
        }
      }
      destFloor = destCandidates[Math.floor(this.rng() * destCandidates.length)];
    }

    const visual = PASSENGER_VISUALS[type];
    const spriteId: CharacterSpriteId =
      type === 'resident'
        ? RESIDENT_SPRITES[Math.floor(this.rng() * RESIDENT_SPRITES.length)]
        : visual.spriteId;

    const maxPatience = options?.patience ?? this.getCurrentPatienceDuration(type);
    const existingOnFloor = this.getWaitingOnFloor(originFloor);
    const leftCount = existingOnFloor.filter((p) => p.side === 'left').length;
    const rightCount = existingOnFloor.filter((p) => p.side === 'right').length;
    const side: 'left' | 'right' =
      options?.side ?? (leftCount <= rightCount ? 'left' : 'right');

    const isNewType = !this.seenTypes.has(type);
    this.seenTypes.add(type);
    this.lastSpawnedType = type;
    if (type !== 'resident') {
      this.lastSpecialType = type;
    }

    const passenger: Passenger = {
      id: this.nextPassengerId++,
      type,
      spriteId,
      tint: visual.tint,
      originFloor,
      destFloor,
      side,
      state: 'waiting',
      patience: maxPatience,
      maxPatience,
      spaces: visual.spaces,
      spawnOrder: this.nextSpawnOrder++,
    };

    this.passengers.push(passenger);
    this.events.push({ type: 'passenger_spawned', passenger, isNewType });

    if (
      this.doorState === 'open' &&
      !this.isDragging &&
      this.currentFloor === originFloor &&
      this.targetFloor === originFloor
    ) {
      this.processFloorExchange(originFloor);
    }

    return passenger;
  }

  public step(dt: number): void {
    if (this.isPaused || this.isGameOver || dt <= 0) return;
    const clampedDt = Math.min(dt, 0.05);
    this.elapsedSec += clampedDt;

    // 0. Level time limit countdown (Levels mode only; Endless mode has null timeLimit)
    if (!this.tutorialMode && this.levelTimeRemaining !== null && !this.isLevelComplete) {
      this.levelTimeRemaining = Math.max(0, this.levelTimeRemaining - clampedDt);
      if (this.levelTimeRemaining <= 0) {
        this.isGameOver = true;
        this.events.push({
          type: 'game_over',
          score: this.score,
          delivered: this.deliveredCount,
          reason: 'time_up',
        });
        return;
      }
    }

    // 1. Combo decay & active power-up timers
    if (this.turboTimer > 0) {
      this.turboTimer = Math.max(0, this.turboTimer - clampedDt);
    }
    if (this.calmMusicTimer > 0) {
      this.calmMusicTimer = Math.max(0, this.calmMusicTimer - clampedDt);
    }
    if (this.combo > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    // 2. Random events lifecycle + Boss Moment trigger & Runaway Sheep hopping
    if (!this.tutorialMode) {
      this.stepRandomEvents(clampedDt);
      if (this.levelDef?.boss && !this.bossTriggered && this.elapsedSec >= 3.0) {
        this.triggerBossMoment();
      }
      if (this.runawaySheepFloor !== null) {
        this.sheepHopTimer -= clampedDt;
        if (this.sheepHopTimer <= 0) {
          this.sheepHopTimer = 7.0;
          const nextFloor =
            (this.runawaySheepFloor + 1 + Math.floor(this.rng() * (this.floorCount - 1))) %
            this.floorCount;
          this.runawaySheepFloor = nextFloor;
        }
      }
    }

    // 3. Spawning
    if (this.autoSpawn && !this.tutorialMode) {
      this.spawnTimer -= clampedDt;
      if (this.spawnTimer <= 0) {
        this.spawnPassenger();
        this.spawnTimer = this.getCurrentSpawnInterval();
      }
    }

    // 4. Doors, Diver wet slide, Grandma slow boarding, and elevator motion
    this.stepDoorsAndElevator(clampedDt);
    this.stepSlowBoarding(clampedDt);

    // 5. Cable sway spring physics
    const springK = 18;
    const damping = 5.5;
    const accelSwing = -springK * this.cableSwing - damping * this.cableSwingVel;
    this.cableSwingVel += accelSwing * clampedDt;
    this.cableSwing += this.cableSwingVel * clampedDt;

    // 6. Passenger patience decay (paused during tutorialMode or Calm Music power-up!)
    if (!this.tutorialMode && this.calmMusicTimer <= 0) {
      this.stepPatience(clampedDt);
    }
  }

  private stepSlowBoarding(dt: number): void {
    if (this.doorState !== 'open') return;
    for (const p of this.passengers) {
      if (p.state === 'boarding' && p.originFloor === this.currentFloor) {
        p.boardingTimer = Math.max(0, (p.boardingTimer ?? 0) - dt);
        if (p.boardingTimer <= 0) {
          p.boardingTimer = undefined;
          this.completeBoarding(p, this.currentFloor);
        }
      }
    }
  }

  private stepRandomEvents(dt: number): void {
    if (this.activeEvent) {
      this.activeEvent.timer -= dt;
      if (this.activeEvent.timer <= 0) {
        if (this.activeEvent.phase === 'warning') {
          this.activeEvent.phase = 'active';
          this.activeEvent.timer = this.activeEvent.duration;
          this.events.push({
            type: 'event_started',
            eventType: this.activeEvent.type,
            partyFloor: this.activeEvent.partyFloor,
            durationSec: this.activeEvent.duration,
          });
          if (this.activeEvent.type === 'party_floor' && this.activeEvent.partyFloor !== undefined) {
            this.spawnPassenger({ originFloor: this.activeEvent.partyFloor });
            this.spawnPassenger({ originFloor: this.activeEvent.partyFloor });
          }
        } else {
          const endedType = this.activeEvent.type;
          this.activeEvent = null;
          this.events.push({ type: 'event_ended', eventType: endedType });
          const span = BALANCE.eventIntervalMaxSec - BALANCE.eventIntervalMinSec;
          this.nextEventTimer = BALANCE.eventIntervalMinSec + this.rng() * span;
        }
      }
    } else if (this.autoEvents) {
      this.nextEventTimer -= dt;
      if (this.nextEventTimer <= 0) {
        this.triggerRandomEvent();
      }
    }
  }

  private getEffectiveMaxSpeed(): number {
    let mult = this.runSpeedMult;
    if (this.turboTimer > 0) {
      mult *= 1.55;
    }
    for (const p of this.passengers) {
      if (p.state === 'aboard') {
        mult *= PASSENGER_VISUALS[p.type].speedMultiplier;
      }
    }
    if (this.activeEvent?.type === 'stuck_button' && this.activeEvent.phase === 'active') {
      mult *= BALANCE.stuckButtonSpeedMult;
    }
    return BALANCE.elevatorMaxSpeed * mult;
  }

  private handleFloorPassed(newFloor: number): void {
    if (newFloor === this.lastPassedFloor) return;
    this.lastPassedFloor = newFloor;

    // Thief rule: steals 12 coins per floor passed unless Policeman is aboard!
    const aboard = this.getAboardPassengers();
    const policeman = aboard.find((p) => p.type === 'policeman');
    const stealAmt = this.hasSoftBrakes
      ? Math.max(4, Math.floor(BALANCE.thiefStealPerFloor / 2))
      : BALANCE.thiefStealPerFloor;
    for (const p of aboard) {
      if (p.type === 'thief') {
        if (policeman) {
          this.events.push({
            type: 'thief_blocked',
            thief: p,
            policeman,
            floor: newFloor,
          });
        } else {
          const stolen = Math.min(this.score, stealAmt);
          this.score = Math.max(0, this.score - stealAmt);
          this.events.push({
            type: 'thief_stole',
            passenger: p,
            floor: newFloor,
            amount: stolen > 0 ? stolen : stealAmt,
          });
        }
      }
    }
  }

  private stepDoorsAndElevator(dt: number): void {
    // Handle Diver wet-cabin stopping slide
    if (this.slideTimer > 0) {
      const totalSlideSec = 0.28;
      this.slideTimer = Math.max(0, this.slideTimer - dt);
      const progress = 1 - this.slideTimer / totalSlideSec; // 0 -> 1
      // Smooth sine bump out and back to exact floor Y
      const offset = Math.sin(progress * Math.PI) * this.slidePeakOffset;
      this.elevatorY = this.slideOriginY + offset;
      if (this.slideTimer <= 0) {
        this.elevatorY = this.slideOriginY;
        this.finishArrival(this.slideTargetFloor, this.slideImpactSpeed);
      }
      return;
    }

    const targetY = this.isDragging
      ? (this.dragTargetY ?? this.elevatorY)
      : floorIndexToY(this.targetFloor, this.floorCount);
    const distToTarget = targetY - this.elevatorY;
    const needsToMove = Math.abs(distToTarget) > BALANCE.elevatorSnapThresholdPx;

    if (this.doorState === 'closing') {
      this.doorProgress = Math.max(0, this.doorProgress - dt / BALANCE.doorTransitionSec);
      if (this.doorProgress <= 0) {
        this.doorProgress = 0;
        this.doorState = 'closed';
      }
      return;
    }

    if (this.doorState === 'opening') {
      this.doorProgress = Math.min(1, this.doorProgress + dt / BALANCE.doorTransitionSec);
      if (this.doorProgress >= 1) {
        this.doorProgress = 1;
        this.doorState = 'open';
        this.doorOpenHoldTimer = BALANCE.doorMinOpenSec;
        this.processFloorExchange(this.currentFloor);
      }
      return;
    }

    if (this.doorState === 'open') {
      if (this.doorOpenHoldTimer > 0) {
        this.doorOpenHoldTimer = Math.max(0, this.doorOpenHoldTimer - dt);
      }
      if (needsToMove || this.isDragging) {
        this.cancelSlowBoardingOnCurrentFloor();
        this.doorState = 'closing';
        this.events.push({ type: 'doors_closing', floor: this.currentFloor });
      }
      return;
    }

    // Doors are closed — move elevator
    const maxSpeed = this.getEffectiveMaxSpeed();
    const stuckMult =
      this.activeEvent?.type === 'stuck_button' && this.activeEvent.phase === 'active'
        ? BALANCE.stuckButtonSpeedMult
        : 1.0;

    if (this.isDragging) {
      const desiredVel = Math.max(-maxSpeed * 1.25, Math.min(maxSpeed * 1.25, distToTarget * 14));
      const dv = desiredVel - this.velocityY;
      const maxDv = BALANCE.elevatorAccel * 1.6 * stuckMult * dt;
      this.velocityY += Math.max(-maxDv, Math.min(maxDv, dv));
      if (Math.abs(this.velocityY) > 10) this.lastTravelDir = Math.sign(this.velocityY);
      this.elevatorY += this.velocityY * dt;
      const nearest = yToNearestFloorIndex(this.elevatorY, this.floorCount);
      this.currentFloor = nearest;
      this.handleFloorPassed(nearest);
      this.lastPeakSpeed = Math.max(this.lastPeakSpeed, Math.abs(this.velocityY));
      this.cableSwingVel += (this.velocityY / Math.max(1, maxSpeed)) * 0.35 * dt;
      return;
    }

    if (needsToMove) {
      const dir = Math.sign(distToTarget);
      this.lastTravelDir = dir;
      const absDist = Math.abs(distToTarget);
      const brakingSpeed = Math.sqrt(2 * BALANCE.elevatorDecel * absDist);
      const desiredSpeed = Math.min(maxSpeed, brakingSpeed);
      const desiredVel = dir * desiredSpeed;

      const accelLimit =
        (Math.abs(desiredVel) > Math.abs(this.velocityY)
          ? BALANCE.elevatorAccel
          : BALANCE.elevatorDecel) * stuckMult;
      const dv = desiredVel - this.velocityY;
      const maxDv = accelLimit * dt;
      this.velocityY += Math.max(-maxDv, Math.min(maxDv, dv));

      const nextY = this.elevatorY + this.velocityY * dt;
      if (Math.sign(targetY - nextY) !== dir && Math.abs(targetY - nextY) > 0) {
        this.elevatorY = targetY;
        this.arriveAtFloor(this.targetFloor);
      } else {
        this.elevatorY = nextY;
        const nearest = yToNearestFloorIndex(this.elevatorY, this.floorCount);
        this.currentFloor = nearest;
        this.handleFloorPassed(nearest);
        this.lastPeakSpeed = Math.max(this.lastPeakSpeed, Math.abs(this.velocityY));
        this.cableSwingVel += (this.velocityY / Math.max(1, maxSpeed)) * 0.25 * dt;
        if (
          Math.abs(targetY - this.elevatorY) <= BALANCE.elevatorSnapThresholdPx &&
          Math.abs(this.velocityY) < 160
        ) {
          this.elevatorY = targetY;
          this.arriveAtFloor(this.targetFloor);
        }
      }
    } else {
      this.elevatorY = targetY;
      this.arriveAtFloor(this.targetFloor);
    }
  }

  private arriveAtFloor(floor: number): void {
    const impactSpeed = this.lastPeakSpeed;
    this.velocityY = 0;
    this.lastPeakSpeed = 0;
    this.currentFloor = floor;
    this.handleFloorPassed(floor);

    // Diver rule: wet cabin slides slightly on stop before snapping back & opening doors!
    if (this.isCabinWet() && impactSpeed > 180) {
      const dir = this.lastTravelDir !== 0 ? this.lastTravelDir : 1;
      const minY = floorIndexToY(this.floorCount - 1, this.floorCount) - 30;
      const maxY = floorIndexToY(0, this.floorCount) + 30;
      const targetY = floorIndexToY(floor, this.floorCount);
      const rawOffset = dir * BALANCE.diverSlidePx;
      const clampedPeak = Math.max(minY - targetY, Math.min(maxY - targetY, rawOffset));
      this.slideOriginY = targetY;
      this.slidePeakOffset = clampedPeak;
      this.slideTargetFloor = floor;
      this.slideImpactSpeed = impactSpeed;
      this.slideTimer = 0.28;
      this.events.push({ type: 'diver_wet_slide', floor, slidePx: Math.abs(clampedPeak) });
      return;
    }

    this.finishArrival(floor, impactSpeed);
  }

  private finishArrival(floor: number, impactSpeed: number): void {
    this.cableSwingVel +=
      (impactSpeed / BALANCE.elevatorMaxSpeed) * 4.5 * (this.rng() > 0.5 ? 1 : -1);

    // Clear Balloon Kid forced stop once we arrive at his pressed floor
    if (this.forcedStopFloor === floor) {
      this.forcedStopFloor = null;
    }

    // Hard stop penalties (Chicken Lady egg & Chef cake), unless Soft Brakes upgrade is active
    if (!this.hasSoftBrakes && impactSpeed >= BALANCE.elevatorHighSpeedThreshold) {
      for (const p of this.getAboardPassengers()) {
        if (p.type === 'chicken_lady') {
          this.score = Math.max(0, this.score - BALANCE.chickenEggPenalty);
          this.events.push({
            type: 'egg_broken',
            passenger: p,
            floor,
            penalty: BALANCE.chickenEggPenalty,
          });
        } else if (p.type === 'chef' && !p.cakeRuined) {
          p.cakeRuined = true;
          this.score = Math.max(0, this.score - BALANCE.chefCakePenalty);
          this.events.push({
            type: 'chef_cake_ruined',
            passenger: p,
            floor,
            penalty: BALANCE.chefCakePenalty,
          });
        }
      }
    }

    this.doorState = 'opening';
    this.events.push({ type: 'elevator_arrived', floor, impactSpeed });
    this.events.push({ type: 'doors_opening', floor });
  }

  private completeBoarding(p: Passenger, floor: number): void {
    const aboardBefore = this.getAboardPassengers();

    // NEW Shy Genie rule:
    // - Never vanishes.
    // - Can board a cabin that already has people.
    // - If he boarded an EMPTY cabin, others do not board until he leaves!
    if (p.type === 'shy_genie') {
      p.genieLockedCab = aboardBefore.length === 0;
      const vipsAboard = aboardBefore.filter((existing) => existing.type === 'vip');
      if (vipsAboard.length > 0) {
        for (const v of vipsAboard) v.genieVipBonus = true;
        p.genieVipBonus = true;
        this.events.push({ type: 'passenger_combo', comboId: 'genie_vip', floor });
      }
    } else if (p.type === 'vip') {
      const geniesAboard = aboardBefore.filter((existing) => existing.type === 'shy_genie');
      if (geniesAboard.length > 0) {
        for (const g of geniesAboard) g.genieVipBonus = true;
        p.genieVipBonus = true;
        this.events.push({ type: 'passenger_combo', comboId: 'genie_vip', floor });
      }
    }

    p.state = 'aboard';
    this.events.push({ type: 'passenger_boarded', passenger: p, floor });

    // Balloon Kid rule: presses an extra floor button, elevator MUST stop there!
    if (p.type === 'balloon_kid' && p.pressedExtraFloor === undefined && this.floorCount >= 3) {
      const extraCandidates: number[] = [];
      for (let f = 0; f < this.floorCount; f++) {
        if (f !== floor && f !== p.destFloor) {
          extraCandidates.push(f);
        }
      }
      if (extraCandidates.length > 0) {
        const extraFloor = extraCandidates[Math.floor(this.rng() * extraCandidates.length)];
        p.pressedExtraFloor = extraFloor;
        this.forcedStopFloor = extraFloor;
        this.events.push({ type: 'balloon_kid_pressed_floor', passenger: p, floor: extraFloor });
      }
    }

    // Onion Man + Giant Chaos Combo!
    const aboardNow = this.getAboardPassengers();
    const onion = aboardNow.find((x) => x.type === 'onion_man');
    const giant = aboardNow.find((x) => x.type === 'giant');
    if (onion && giant && (!onion.onionGiantChaos || !giant.onionGiantChaos)) {
      onion.onionGiantChaos = true;
      giant.onionGiantChaos = true;
      this.events.push({ type: 'passenger_combo', comboId: 'onion_giant', floor });
    }
  }

  private processFloorExchange(floor: number): void {
    // 0. Runaway Sheep boss catch!
    if (this.runawaySheepFloor === floor) {
      const bonus = 40;
      this.score += bonus;
      this.runawaySheepFloor = null;
      this.events.push({ type: 'sheep_caught', floor, bonus });
    }

    // Clear forced stop if doors opened on it
    if (this.forcedStopFloor === floor) {
      this.forcedStopFloor = null;
    }

    // 1. Disembark passengers whose destination is this floor
    const delivering = this.passengers.filter(
      (p) => p.state === 'aboard' && p.destFloor === floor,
    );
    for (const p of delivering) {
      this.deliverPassenger(p, floor);
      if (this.isLevelComplete) return;
    }

    // 2. Board waiting passengers in waiting order if capacity allows
    const waiting = this.getWaitingOnFloor(floor).filter((p) => p.state === 'waiting');
    let hitCapacity = false;
    let notifiedGenieLock = false;

    for (const p of waiting) {
      // NEW Shy Genie lock: if a Shy Genie boarded an empty cabin and is still aboard,
      // NO ONE else can board until he leaves (they stay waiting on their floor).
      const lockingGenie = this.isCabinLockedByGenie();
      if (lockingGenie) {
        if (!notifiedGenieLock) {
          notifiedGenieLock = true;
          this.events.push({ type: 'genie_cabin_locked', genie: lockingGenie, floor });
        }
        break;
      }

      if (this.getRemainingCapacity() >= p.spaces) {
        if (p.type === 'grandma') {
          // Grandma boards slowly!
          p.state = 'boarding';
          p.boardingTimer = BALANCE.grandmaBoardDelaySec;
          this.doorOpenHoldTimer = Math.max(this.doorOpenHoldTimer, BALANCE.grandmaBoardDelaySec + 0.15);
        } else {
          this.completeBoarding(p, floor);
        }
      } else {
        hitCapacity = true;
      }
    }

    if (hitCapacity && waiting.length > 0) {
      this.events.push({ type: 'capacity_full', floor });
    }
  }

  private deliverPassenger(p: Passenger, floor: number): void {
    this.passengers = this.passengers.filter((item) => item.id !== p.id);
    this.deliveredCount += 1;

    if (this.comboTimer > 0) {
      this.combo = Math.min(BALANCE.maxCombo, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this.comboTimer = BALANCE.comboWindowSec;

    const fastBonus = p.patience / p.maxPatience > BALANCE.fastBonusPatienceRatio;
    let baseCoins =
      BALANCE.baseDeliveryCoins + (fastBonus ? BALANCE.fastBonusCoins : 0) + this.runBonusCoins;

    // Special reward multipliers
    if (p.type === 'vip' || p.genieVipBonus) {
      baseCoins *= BALANCE.vipRewardMultiplier;
    } else if (p.type === 'delivery_man') {
      baseCoins *= BALANCE.deliveryManRewardMultiplier;
    } else if (p.type === 'astronaut') {
      baseCoins = Math.round(baseCoins * BALANCE.astronautRewardMultiplier);
    }

    // Party floor event OR Wedding Party boss on Top Floor: double coins!
    const isPartyFloor =
      (this.activeEvent?.type === 'party_floor' &&
        this.activeEvent.phase === 'active' &&
        (this.activeEvent.partyFloor === floor || this.activeEvent.partyFloor === p.originFloor)) ||
      (this.levelDef?.boss === 'wedding_party' && this.bossTriggered && floor === this.floorCount - 1);
    if (isPartyFloor) {
      baseCoins *= BALANCE.partyCoinMultiplier;
    }

    let coinsEarned = Math.round(baseCoins * this.combo);

    // Grandma gives a generous tip!
    if (p.type === 'grandma') {
      coinsEarned += BALANCE.grandmaTipCoins;
    }
    if (p.onionGiantChaos) {
      coinsEarned += 18;
    }

    this.score += coinsEarned;

    this.events.push({
      type: 'passenger_delivered',
      passenger: p,
      floor,
      coinsEarned,
      fastBonus,
      combo: this.combo,
      partyBonus: isPartyFloor,
    });

    // Check Level Goal Completion!
    if (this.levelDef && this.deliveredCount >= this.levelDef.targetDeliveries && !this.isLevelComplete) {
      this.isLevelComplete = true;
      this.isGameOver = true;
      const stars = this.strikes === 0 ? 3 : this.strikes === 1 ? 2 : 1;
      this.events.push({
        type: 'level_complete',
        level: this.levelDef.level,
        stars,
        score: this.score,
        delivered: this.deliveredCount,
      });
      return;
    }

    // Every 10 deliveries: offer a choice of 1 of 3 upgrades for the current run!
    if (!this.tutorialMode && this.deliveredCount >= this.nextUpgradeMilestone) {
      const milestone = this.nextUpgradeMilestone;
      this.nextUpgradeMilestone += 10;
      const pool = [...RUN_UPGRADES].map((u) => u.id);
      const choices: RunUpgradeId[] = [];
      while (choices.length < 3 && pool.length > 0) {
        const idx = Math.floor(this.rng() * pool.length);
        choices.push(pool.splice(idx, 1)[0]);
      }
      this.events.push({ type: 'upgrade_choice_ready', choices, milestone });
    }
  }

  private stepPatience(dt: number): void {
    const aboard = this.getAboardPassengers();
    const onionAboard = aboard.some((p) => p.type === 'onion_man');
    const chaosActive = onionAboard && aboard.some((p) => p.type === 'giant');

    const expired: Passenger[] = [];
    for (const p of this.passengers) {
      // Do not penalize Grandma while she is actively stepping into the cab
      if (p.state === 'boarding') continue;

      let drainMult = this.runPatienceDrainMult;
      if (onionAboard && p.state === 'aboard' && p.type !== 'onion_man') {
        drainMult *= chaosActive ? BALANCE.onionDrainMultiplier + 0.25 : BALANCE.onionDrainMultiplier;
      }
      p.patience -= dt * drainMult;
      if (p.patience <= 0) {
        p.patience = 0;
        expired.push(p);
      }
    }

    for (const p of expired) {
      this.passengers = this.passengers.filter((item) => item.id !== p.id);
      this.strikes += 1;
      this.combo = 0;
      this.comboTimer = 0;
      this.events.push({
        type: 'passenger_angry_leave',
        passenger: p,
        strikes: this.strikes,
      });
      if (this.strikes >= BALANCE.maxStrikes && !this.isGameOver) {
        this.isGameOver = true;
        this.events.push({
          type: 'game_over',
          score: this.score,
          delivered: this.deliveredCount,
          reason: 'strikes',
        });
        break;
      }
    }
  }
}

export { LAYOUT, PASSENGER_ORDER };
