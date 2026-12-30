import {
  BALANCE,
  LAYOUT,
  PASSENGER_ORDER,
  PASSENGER_VISUALS,
  floorIndexToY,
  yToNearestFloorIndex,
  type CharacterSpriteId,
  type PassengerType,
  type RandomEventType,
} from '../config/gameConfig';

export type DoorState = 'closed' | 'opening' | 'open' | 'closing';

export type PassengerState = 'waiting' | 'aboard';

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
  | { type: 'genie_vanished'; passenger: Passenger; floor: number }
  | { type: 'egg_broken'; passenger: Passenger; floor: number; penalty: number }
  | { type: 'thief_stole'; passenger: Passenger; floor: number; amount: number }
  | { type: 'thief_blocked'; thief: Passenger; policeman: Passenger; floor: number }
  | { type: 'capacity_full'; floor: number }
  | { type: 'event_warning'; eventType: RandomEventType; partyFloor?: number; warningSec: number }
  | { type: 'event_started'; eventType: RandomEventType; partyFloor?: number; durationSec: number }
  | { type: 'event_ended'; eventType: RandomEventType }
  | { type: 'game_over'; score: number; delivered: number };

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
}

export class ElevatorSim {
  public readonly floorCount: number;
  private readonly rng: () => number;
  public autoSpawn: boolean;
  public autoEvents: boolean;
  public tutorialMode: boolean;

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

  // Run state
  public elapsedSec = 0;
  public score = 0;
  public deliveredCount = 0;
  public strikes = 0;
  public combo = 0;
  public comboTimer = 0;
  public isGameOver = false;
  public isPaused = false;

  // Passengers & progressive introduction
  private nextPassengerId = 1;
  private nextSpawnOrder = 1;
  private spawnTimer: number = BALANCE.initialSpawnDelaySec;
  public passengers: Passenger[] = [];
  public seenTypes: Set<PassengerType>;

  // Random events
  public activeEvent: ActiveEventState | null = null;
  private nextEventTimer: number = BALANCE.eventFirstDelaySec;

  // Pending event queue consumed by the renderer/audio layer
  private events: SimEvent[] = [];

  constructor(options: SimOptions = {}) {
    this.floorCount = options.floorCount ?? BALANCE.startFloors;
    this.rng = options.rng ?? Math.random;
    this.autoSpawn = options.autoSpawn ?? true;
    this.autoEvents = options.autoEvents ?? true;
    this.tutorialMode = options.tutorialMode ?? false;
    this.seenTypes = new Set<PassengerType>(options.seenTypes ?? ['resident']);
    this.elevatorY = floorIndexToY(0, this.floorCount);
  }

  public drainEvents(): SimEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  public getUsedCapacity(): number {
    let used = 0;
    for (const p of this.passengers) {
      if (p.state === 'aboard') {
        used += p.spaces;
      }
    }
    return used;
  }

  public getRemainingCapacity(): number {
    return Math.max(0, BALANCE.capacity - this.getUsedCapacity());
  }

  public getWaitingOnFloor(floor: number): Passenger[] {
    return this.passengers
      .filter((p) => p.state === 'waiting' && p.originFloor === floor)
      .sort((a, b) => a.spawnOrder - b.spawnOrder);
  }

  public getAboardPassengers(): Passenger[] {
    return this.passengers.filter((p) => p.state === 'aboard');
  }

  public getUnlockedPassengerTypes(): PassengerType[] {
    return PASSENGER_ORDER.filter(
      (type) => this.deliveredCount >= PASSENGER_VISUALS[type].unlockDeliveries,
    );
  }

  public getCurrentPatienceDuration(type: PassengerType = 'resident'): number {
    if (type === 'vip') {
      return Math.max(BALANCE.patienceMinSec, BALANCE.vipPatienceSec);
    }
    const minutes = this.elapsedSec / 60;
    return Math.max(
      BALANCE.patienceMinSec,
      BALANCE.patienceStartSec - minutes * BALANCE.patienceDecayPerMin,
    );
  }

  public getCurrentSpawnInterval(): number {
    const t = Math.min(1, this.elapsedSec / BALANCE.spawnRampDurationSec);
    return BALANCE.spawnStartSec - t * (BALANCE.spawnStartSec - BALANCE.spawnMinSec);
  }

  public getDayProgress(): number {
    return (this.elapsedSec % BALANCE.dayCycleSec) / BALANCE.dayCycleSec;
  }

  public setTargetFloor(floor: number): void {
    if (this.isGameOver) return;
    const clamped = Math.max(0, Math.min(this.floorCount - 1, floor));
    if (clamped === this.targetFloor && !this.isDragging) {
      const targetY = floorIndexToY(clamped, this.floorCount);
      if (
        Math.abs(this.elevatorY - targetY) <= BALANCE.elevatorSnapThresholdPx &&
        this.doorState === 'closed'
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
      this.doorState = 'closing';
      this.events.push({ type: 'doors_closing', floor: this.currentFloor });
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
    const snapFloor = yToNearestFloorIndex(this.dragTargetY ?? this.elevatorY, this.floorCount);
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

  private pickNextPassengerType(): PassengerType {
    const unlocked = this.getUnlockedPassengerTypes();
    // Prioritize introducing an unseen unlocked passenger type one at a time!
    for (const type of unlocked) {
      if (!this.seenTypes.has(type)) {
        return type;
      }
    }
    if (unlocked.length === 1) return 'resident';
    // 55% resident, 45% special unlocked passenger
    if (this.rng() < 0.55) return 'resident';
    const specials = unlocked.filter((t) => t !== 'resident');
    return specials[Math.floor(this.rng() * specials.length)];
  }

  public spawnPassenger(options?: {
    type?: PassengerType;
    originFloor?: number;
    destFloor?: number;
    side?: 'left' | 'right';
    patience?: number;
  }): Passenger | null {
    let originFloor = options?.originFloor;
    if (originFloor === undefined) {
      const candidates: number[] = [];
      for (let f = 0; f < this.floorCount; f++) {
        if (this.getWaitingOnFloor(f).length < BALANCE.maxWaitingPerFloor) {
          candidates.push(f);
        }
      }
      if (candidates.length === 0) return null;
      originFloor = candidates[Math.floor(this.rng() * candidates.length)];
    }

    let destFloor = options?.destFloor;
    if (destFloor === undefined || destFloor === originFloor) {
      const destCandidates: number[] = [];
      for (let f = 0; f < this.floorCount; f++) {
        if (f !== originFloor) destCandidates.push(f);
      }
      destFloor = destCandidates[Math.floor(this.rng() * destCandidates.length)];
    }

    const type: PassengerType = options?.type ?? this.pickNextPassengerType();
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

    // 1. Combo decay timer
    if (this.combo > 0) {
      this.comboTimer -= clampedDt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    // 2. Random events lifecycle (warning 2s -> active -> end)
    if (!this.tutorialMode) {
      this.stepRandomEvents(clampedDt);
    }

    // 3. Spawning
    if (this.autoSpawn && !this.tutorialMode) {
      this.spawnTimer -= clampedDt;
      if (this.spawnTimer <= 0) {
        this.spawnPassenger();
        this.spawnTimer = this.getCurrentSpawnInterval();
      }
    }

    // 4. Doors and elevator motion
    this.stepDoorsAndElevator(clampedDt);

    // 5. Cable sway spring physics
    const springK = 18;
    const damping = 5.5;
    const accelSwing = -springK * this.cableSwing - damping * this.cableSwingVel;
    this.cableSwingVel += accelSwing * clampedDt;
    this.cableSwing += this.cableSwingVel * clampedDt;

    // 6. Passenger patience decay (including Onion Man +50% drain on others aboard!)
    if (!this.tutorialMode) {
      this.stepPatience(clampedDt);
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
          // Party floor spawns eager passengers immediately!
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
    let mult = 1.0;
    for (const p of this.passengers) {
      if (p.state === 'aboard') {
        mult = Math.min(mult, PASSENGER_VISUALS[p.type].speedMultiplier);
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

    // Thief rule: steals 3 coins per floor passed unless Policeman is aboard!
    const aboard = this.getAboardPassengers();
    const policeman = aboard.find((p) => p.type === 'policeman');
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
          const stolen = Math.min(this.score, BALANCE.thiefStealPerFloor);
          this.score = Math.max(0, this.score - BALANCE.thiefStealPerFloor);
          this.events.push({
            type: 'thief_stole',
            passenger: p,
            floor: newFloor,
            amount: stolen > 0 ? stolen : BALANCE.thiefStealPerFloor,
          });
        }
      }
    }
  }

  private stepDoorsAndElevator(dt: number): void {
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
    this.cableSwingVel +=
      (impactSpeed / BALANCE.elevatorMaxSpeed) * 4.5 * (this.rng() > 0.5 ? 1 : -1);

    // Chicken Lady rule: a stop from high speed breaks an egg (-5 coins)!
    if (impactSpeed >= BALANCE.elevatorHighSpeedThreshold) {
      for (const p of this.getAboardPassengers()) {
        if (p.type === 'chicken_lady') {
          this.score = Math.max(0, this.score - BALANCE.chickenEggPenalty);
          this.events.push({
            type: 'egg_broken',
            passenger: p,
            floor,
            penalty: BALANCE.chickenEggPenalty,
          });
        }
      }
    }

    this.doorState = 'opening';
    this.events.push({ type: 'elevator_arrived', floor, impactSpeed });
    this.events.push({ type: 'doors_opening', floor });
  }

  private processFloorExchange(floor: number): void {
    // 1. Disembark passengers whose destination is this floor
    const delivering = this.passengers.filter(
      (p) => p.state === 'aboard' && p.destFloor === floor,
    );
    for (const p of delivering) {
      this.deliverPassenger(p, floor);
    }

    // 2. Board waiting passengers in waiting order if capacity allows
    const waiting = this.getWaitingOnFloor(floor);
    let hitCapacity = false;
    for (const p of waiting) {
      if (this.getRemainingCapacity() >= p.spaces) {
        // Shy Genie rule: if a Shy Genie is already aboard and someone else boards, Genie vanishes!
        const geniesAboard = this.passengers.filter(
          (existing) => existing.state === 'aboard' && existing.type === 'shy_genie',
        );
        for (const genie of geniesAboard) {
          this.passengers = this.passengers.filter((item) => item.id !== genie.id);
          this.events.push({ type: 'genie_vanished', passenger: genie, floor });
        }

        p.state = 'aboard';
        this.events.push({ type: 'passenger_boarded', passenger: p, floor });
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
    let baseCoins = BALANCE.baseDeliveryCoins + (fastBonus ? BALANCE.fastBonusCoins : 0);

    // VIP rule: triple reward!
    if (p.type === 'vip') {
      baseCoins *= BALANCE.vipRewardMultiplier;
    }

    // Party floor event: double coins for deliveries to or from the party floor!
    const isPartyFloor =
      this.activeEvent?.type === 'party_floor' &&
      this.activeEvent.phase === 'active' &&
      (this.activeEvent.partyFloor === floor || this.activeEvent.partyFloor === p.originFloor);
    if (isPartyFloor) {
      baseCoins *= BALANCE.partyCoinMultiplier;
    }

    const coinsEarned = baseCoins * this.combo;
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
  }

  private stepPatience(dt: number): void {
    const onionAboard = this.passengers.some(
      (p) => p.state === 'aboard' && p.type === 'onion_man',
    );

    const expired: Passenger[] = [];
    for (const p of this.passengers) {
      // Onion Man rule: other passengers aboard lose patience 50% faster!
      const drainMult =
        onionAboard && p.state === 'aboard' && p.type !== 'onion_man'
          ? BALANCE.onionDrainMultiplier
          : 1.0;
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
        });
        break;
      }
    }
  }
}

export { LAYOUT };
