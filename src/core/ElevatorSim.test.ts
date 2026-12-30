import { describe, expect, it } from 'vitest';
import { ElevatorSim } from './ElevatorSim';
import { BALANCE } from '../config/gameConfig';
import { SaveManager, SAVE_STORAGE_KEY } from '../state/saveManager';

function advance(sim: ElevatorSim, seconds: number, step = 1 / 60): void {
  const steps = Math.ceil(seconds / step);
  for (let i = 0; i < steps; i++) {
    sim.step(step);
  }
}

describe('ElevatorSim core mechanics', () => {
  it('accelerates, decelerates, snaps to target floor, and opens doors in 0.3s', () => {
    const sim = new ElevatorSim({ autoSpawn: false, rng: () => 0.5 });
    expect(sim.currentFloor).toBe(0);
    expect(sim.doorState).toBe('open');

    sim.setTargetFloor(3);
    expect(sim.doorState).toBe('closing');

    // Close doors (0.3s)
    advance(sim, 0.32);
    expect(sim.doorState).toBe('closed');

    // Travel to floor 3 and open doors
    advance(sim, 2.0);
    expect(sim.currentFloor).toBe(3);
    expect(sim.doorState).toBe('open');
    expect(sim.velocityY).toBe(0);
  });

  it('boards passengers in waiting order and respects capacity of 4', () => {
    const sim = new ElevatorSim({ autoSpawn: false, rng: () => 0.5 });
    // Move away first so passengers queue on floor 0
    sim.setTargetFloor(2);
    advance(sim, 2.0);

    const spawnedIds: number[] = [];
    for (let i = 0; i < 5; i++) {
      const p = sim.spawnPassenger({ originFloor: 0, destFloor: 4 });
      if (p) spawnedIds.push(p.id);
    }
    expect(spawnedIds.length).toBe(5);

    // Return to floor 0
    sim.setTargetFloor(0);
    advance(sim, 2.5);

    const aboard = sim.getAboardPassengers();
    expect(aboard.length).toBe(BALANCE.capacity);
    expect(aboard.map((p) => p.id)).toEqual(spawnedIds.slice(0, 4));
    expect(sim.getWaitingOnFloor(0).map((p) => p.id)).toEqual([spawnedIds[4]]);
  });

  it('awards 10 coins + 5 fast bonus and increments combo up to x5 within 6s', () => {
    const sim = new ElevatorSim({ autoSpawn: false, rng: () => 0.5 });
    // Spawn 2 passengers at floor 0 going to floor 1
    sim.spawnPassenger({ originFloor: 0, destFloor: 1, patience: 25 });
    sim.spawnPassenger({ originFloor: 0, destFloor: 1, patience: 25 });
    expect(sim.getAboardPassengers().length).toBe(2);

    sim.setTargetFloor(1);
    advance(sim, 1.5);

    // First delivery: (10 + 5) * 1 = 15, Second delivery: (10 + 5) * 2 = 30 => total 45
    expect(sim.deliveredCount).toBe(2);
    expect(sim.combo).toBe(2);
    expect(sim.score).toBe(45);
  });

  it('gives 1 strike when patience expires and ends run at 3 strikes', () => {
    const sim = new ElevatorSim({ autoSpawn: false, rng: () => 0.5 });
    sim.spawnPassenger({ originFloor: 2, destFloor: 4, patience: 1.0 });
    sim.spawnPassenger({ originFloor: 3, destFloor: 4, patience: 2.0 });
    sim.spawnPassenger({ originFloor: 4, destFloor: 1, patience: 3.0 });

    advance(sim, 1.1);
    expect(sim.strikes).toBe(1);
    expect(sim.isGameOver).toBe(false);

    advance(sim, 1.1);
    expect(sim.strikes).toBe(2);
    expect(sim.isGameOver).toBe(false);

    advance(sim, 1.1);
    expect(sim.strikes).toBe(3);
    expect(sim.isGameOver).toBe(true);
  });

  it('ramps spawn interval from 6s down to 3s and never drops patience below 12s', () => {
    const sim = new ElevatorSim({ autoSpawn: false });
    expect(sim.getCurrentSpawnInterval()).toBeCloseTo(6.0, 2);
    expect(sim.getCurrentPatienceDuration()).toBeCloseTo(25.0, 2);

    sim.elapsedSec = 600;
    expect(sim.getCurrentSpawnInterval()).toBeCloseTo(3.0, 2);
    expect(sim.getCurrentPatienceDuration()).toBe(12);
  });
});

describe('SaveManager', () => {
  it('persists versioned save data and resets cleanly', () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };

    const mgr = new SaveManager(fakeStorage);
    expect(mgr.get().settings.language).toBe('ar');
    mgr.recordRun(120, 6);
    mgr.updateSettings({ language: 'en', reducedMotion: true });

    expect(store.has(SAVE_STORAGE_KEY)).toBe(true);

    const mgr2 = new SaveManager(fakeStorage);
    expect(mgr2.get().bestScore).toBe(120);
    expect(mgr2.get().coins).toBe(120);
    expect(mgr2.get().settings.language).toBe('en');
    expect(mgr2.get().settings.reducedMotion).toBe(true);

    mgr2.reset();
    expect(mgr2.get().bestScore).toBe(0);
    expect(mgr2.get().settings.language).toBe('ar');
  });
});
