import {
  BALANCE,
  LAYOUT,
  PASSENGER_VISUALS,
  floorIndexToY,
  yToNearestFloorIndex,
  type CharacterSpriteId,
  type PassengerType,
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

export type SimEvent =
  | { type: 'elevator_arrived'; floor: number; impactSpeed: number }
  | { type: 'doors_opening'; floor: number }
  | { type: 'doors_closing'; floor: number }
  | { type: 'passenger_spawned'; passenger: Passenger }
  | { type: 'passenger_boarded'; passenger: Passenger; floor: number }
  | {
      type: 'passenger_delivered';
      passenger: Passenger;
      floor: number;
      coinsEarned: number;
      fastBonus: boolean;
      combo: number;
    }
  | { type: 'passenger_angry_leave'; passenger: Passenger; strikes: number }
  | { type: 'capacity_full'; floor: number }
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
}

export class ElevatorSim {
  public readonly floorCount: number;
  private readonly rng: () => number;
  public autoSpawn: boolean;

  // Elevator physical state
  public elevatorY: number;
  public velocityY = 0;
  public targetFloor = 0;
  public currentFloor = 0;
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

  // Passengers
  private nextPassengerId = 1;
  private nextSpawnOrder = 1;
  private spawnTimer: number = BALANCE.initialSpawnDelaySec;
  public passengers: Passenger[] = [];

  // Pending event queue consumed by the renderer/audio layer
  private events: SimEvent[] = [];

  constructor(options: SimOptions = {}) {
    this.floorCount = options.floorCount ?? BALANCE.startFloors;
    this.rng = options.rng ?? Math.random;
    this.autoSpawn = options.autoSpawn ?? true;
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

  public getCurrentPatienceDuration(): number {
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
    // 0..1 cyclic day -> sunset -> night -> dawn
    return (this.elapsedSec % BALANCE.dayCycleSec) / BALANCE.dayCycleSec;
  }

  public setTargetFloor(floor: number): void {
    if (this.isGameOver) return;
    const clamped = Math.max(0, Math.min(this.floorCount - 1, floor));
    if (clamped === this.targetFloor && !this.isDragging) {
      // If already stopped at this floor with closed doors, reopen them
      const targetY = floorIndexToY(clamped, this.floorCount);
      if (Math.abs(this.elevatorY - targetY) <= BALANCE.elevatorSnapThresholdPx && this.doorState === 'closed') {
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
    this.dragTargetY = Math.max(minY, Math.min(maxY, current + deltaY * BALANCE.dragSensitivity));
  }

  public endDrag(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    const snapFloor = yToNearestFloorIndex(this.dragTargetY ?? this.elevatorY, this.floorCount);
    this.dragTargetY = null;
    this.targetFloor = snapFloor;
  }

  public spawnPassenger(options?: {
    type?: PassengerType;
    originFloor?: number;
    destFloor?: number;
    side?: 'left' | 'right';
    patience?: number;
  }): Passenger | null {
    // Pick origin floor that is not full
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

    const type: PassengerType = options?.type ?? 'resident';
    const visual = PASSENGER_VISUALS[type];
    const spriteId: CharacterSpriteId =
      type === 'resident'
        ? RESIDENT_SPRITES[Math.floor(this.rng() * RESIDENT_SPRITES.length)]
        : visual.spriteId;

    const maxPatience = options?.patience ?? this.getCurrentPatienceDuration();
    const existingOnFloor = this.getWaitingOnFloor(originFloor);
    const leftCount = existingOnFloor.filter((p) => p.side === 'left').length;
    const rightCount = existingOnFloor.filter((p) => p.side === 'right').length;
    const side: 'left' | 'right' =
      options?.side ?? (leftCount <= rightCount ? 'left' : 'right');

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
    this.events.push({ type: 'passenger_spawned', passenger });

    // If elevator is already open at this floor, board immediately if capacity allows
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

    // 2. Spawning
    if (this.autoSpawn) {
      this.spawnTimer -= clampedDt;
      if (this.spawnTimer <= 0) {
        this.spawnPassenger();
        this.spawnTimer = this.getCurrentSpawnInterval();
      }
    }

    // 3. Doors and elevator motion
    this.stepDoorsAndElevator(clampedDt);

    // 4. Cable sway spring physics
    const springK = 18;
    const damping = 5.5;
    const accelSwing = -springK * this.cableSwing - damping * this.cableSwingVel;
    this.cableSwingVel += accelSwing * clampedDt;
    this.cableSwing += this.cableSwingVel * clampedDt;

    // 5. Passenger patience decay
    this.stepPatience(clampedDt);
  }

  private getEffectiveMaxSpeed(): number {
    let mult = 1.0;
    for (const p of this.passengers) {
      if (p.state === 'aboard') {
        mult = Math.min(mult, PASSENGER_VISUALS[p.type].speedMultiplier);
      }
    }
    return BALANCE.elevatorMaxSpeed * mult;
  }

  private stepDoorsAndElevator(dt: number): void {
    const targetY = this.isDragging
      ? (this.dragTargetY ?? this.elevatorY)
      : floorIndexToY(this.targetFloor, this.floorCount);
    const distToTarget = targetY - this.elevatorY;
    const needsToMove = Math.abs(distToTarget) > BALANCE.elevatorSnapThresholdPx;

    // Door state machine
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

    // Doors are closed — move elevator!
    const maxSpeed = this.getEffectiveMaxSpeed();
    if (this.isDragging) {
      // Smoothly follow drag target with crisp responsiveness
      const desiredVel = Math.max(-maxSpeed * 1.25, Math.min(maxSpeed * 1.25, distToTarget * 14));
      const dv = desiredVel - this.velocityY;
      const maxDv = BALANCE.elevatorAccel * 1.6 * dt;
      this.velocityY += Math.max(-maxDv, Math.min(maxDv, dv));
      this.elevatorY += this.velocityY * dt;
      this.currentFloor = yToNearestFloorIndex(this.elevatorY, this.floorCount);
      this.lastPeakSpeed = Math.max(this.lastPeakSpeed, Math.abs(this.velocityY));
      this.cableSwingVel += (this.velocityY / maxSpeed) * 0.35 * dt;
      return;
    }

    if (needsToMove) {
      const dir = Math.sign(distToTarget);
      const absDist = Math.abs(distToTarget);
      // Stopping distance v^2 / (2 * decel)
      const brakingSpeed = Math.sqrt(2 * BALANCE.elevatorDecel * absDist);
      const desiredSpeed = Math.min(maxSpeed, brakingSpeed);
      const desiredVel = dir * desiredSpeed;

      const accelLimit = Math.abs(desiredVel) > Math.abs(this.velocityY)
        ? BALANCE.elevatorAccel
        : BALANCE.elevatorDecel;
      const dv = desiredVel - this.velocityY;
      const maxDv = accelLimit * dt;
      this.velocityY += Math.max(-maxDv, Math.min(maxDv, dv));

      const nextY = this.elevatorY + this.velocityY * dt;
      // Prevent overshoot
      if (Math.sign(targetY - nextY) !== dir && Math.abs(targetY - nextY) > 0) {
        this.elevatorY = targetY;
        this.arriveAtFloor(this.targetFloor);
      } else {
        this.elevatorY = nextY;
        this.currentFloor = yToNearestFloorIndex(this.elevatorY, this.floorCount);
        this.lastPeakSpeed = Math.max(this.lastPeakSpeed, Math.abs(this.velocityY));
        this.cableSwingVel += (this.velocityY / maxSpeed) * 0.25 * dt;
        if (Math.abs(targetY - this.elevatorY) <= BALANCE.elevatorSnapThresholdPx && Math.abs(this.velocityY) < 160) {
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
    this.cableSwingVel += (impactSpeed / BALANCE.elevatorMaxSpeed) * 4.5 * (this.rng() > 0.5 ? 1 : -1);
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
    // Remove passenger from list
    this.passengers = this.passengers.filter((item) => item.id !== p.id);
    this.deliveredCount += 1;

    // Update combo: deliveries within comboWindowSec raise combo up to maxCombo
    if (this.comboTimer > 0) {
      this.combo = Math.min(BALANCE.maxCombo, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this.comboTimer = BALANCE.comboWindowSec;

    const fastBonus = p.patience / p.maxPatience > BALANCE.fastBonusPatienceRatio;
    const baseCoins = BALANCE.baseDeliveryCoins + (fastBonus ? BALANCE.fastBonusCoins : 0);
    const coinsEarned = baseCoins * this.combo;
    this.score += coinsEarned;

    this.events.push({
      type: 'passenger_delivered',
      passenger: p,
      floor,
      coinsEarned,
      fastBonus,
      combo: this.combo,
    });
  }

  private stepPatience(dt: number): void {
    const expired: Passenger[] = [];
    for (const p of this.passengers) {
      p.patience -= dt;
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
