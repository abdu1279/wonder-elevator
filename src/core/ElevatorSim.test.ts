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
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    expect(sim.currentFloor).toBe(0);
    expect(sim.doorState).toBe('open');

    sim.setTargetFloor(3);
    expect(sim.doorState).toBe('closing');

    advance(sim, 0.32);
    expect(sim.doorState).toBe('closed');

    advance(sim, 2.0);
    expect(sim.currentFloor).toBe(3);
    expect(sim.doorState).toBe('open');
    expect(sim.velocityY).toBe(0);
  });

  it('boards passengers in waiting order and respects capacity of 4', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    sim.setTargetFloor(2);
    advance(sim, 2.0);

    const spawnedIds: number[] = [];
    for (let i = 0; i < 5; i++) {
      const p = sim.spawnPassenger({ originFloor: 0, destFloor: 4 });
      if (p) spawnedIds.push(p.id);
    }
    expect(spawnedIds.length).toBe(5);

    sim.setTargetFloor(0);
    advance(sim, 2.5);

    const aboard = sim.getAboardPassengers();
    expect(aboard.length).toBe(BALANCE.capacity);
    expect(aboard.map((p) => p.id)).toEqual(spawnedIds.slice(0, 4));
    expect(sim.getWaitingOnFloor(0).map((p) => p.id)).toEqual([spawnedIds[4]]);
  });

  it('awards 10 coins + 5 fast bonus and increments combo up to x5 within 6s', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    sim.spawnPassenger({ originFloor: 0, destFloor: 1, patience: 25 });
    sim.spawnPassenger({ originFloor: 0, destFloor: 1, patience: 25 });
    expect(sim.getAboardPassengers().length).toBe(2);

    sim.setTargetFloor(1);
    advance(sim, 1.5);

    expect(sim.deliveredCount).toBe(2);
    expect(sim.combo).toBe(2);
    expect(sim.score).toBe(45);
  });

  it('gives 1 strike when patience expires and ends run at 3 strikes', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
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
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false });
    expect(sim.getCurrentSpawnInterval()).toBeCloseTo(6.0, 2);
    expect(sim.getCurrentPatienceDuration()).toBeCloseTo(25.0, 2);

    sim.elapsedSec = 600;
    expect(sim.getCurrentSpawnInterval()).toBeCloseTo(3.0, 2);
    expect(sim.getCurrentPatienceDuration()).toBe(12);
  });
});

describe('All 8 passenger rules', () => {
  it('Shy Genie vanishes with no reward and no strike if someone else boards', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    const genie = sim.spawnPassenger({ type: 'shy_genie', originFloor: 0, destFloor: 4 });
    expect(genie).not.toBeNull();
    expect(sim.getAboardPassengers().length).toBe(1);

    // Another passenger boards on floor 0 -> genie vanishes!
    sim.spawnPassenger({ type: 'resident', originFloor: 0, destFloor: 2 });
    const events = sim.drainEvents();
    expect(events.some((e) => e.type === 'genie_vanished')).toBe(true);
    expect(sim.getAboardPassengers().map((p) => p.type)).toEqual(['resident']);
    expect(sim.score).toBe(0);
    expect(sim.strikes).toBe(0);
  });

  it('Onion Man makes other passengers aboard lose patience 50% faster', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    const onion = sim.spawnPassenger({ type: 'onion_man', originFloor: 0, destFloor: 4, patience: 20 })!;
    const neighbor = sim.spawnPassenger({ type: 'resident', originFloor: 0, destFloor: 4, patience: 20 })!;

    advance(sim, 2.0);
    expect(onion.patience).toBeCloseTo(18.0, 1);
    expect(neighbor.patience).toBeCloseTo(17.0, 1); // 2s * 1.5 = 3s lost
  });

  it('Giant uses 2 spaces and slows the elevator by 30%', () => {
    const simNormal = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    simNormal.spawnPassenger({ type: 'resident', originFloor: 0, destFloor: 4 });
    simNormal.setTargetFloor(4);
    advance(simNormal, 0.9);
    const normalY = simNormal.elevatorY;

    const simGiant = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    simGiant.spawnPassenger({ type: 'giant', originFloor: 0, destFloor: 4 });
    expect(simGiant.getUsedCapacity()).toBe(2);
    expect(simGiant.getRemainingCapacity()).toBe(2);

    simGiant.setTargetFloor(4);
    advance(simGiant, 0.9);
    // Higher Y means less distance climbed upward (groundY = 1796, upper floors have smaller Y)
    expect(simGiant.elevatorY).toBeGreaterThan(normalY);
  });

  it('Chicken Lady breaks an egg (-5 coins) on a stop from high speed', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    sim.score = 20;
    sim.spawnPassenger({ type: 'chicken_lady', originFloor: 0, destFloor: 4, patience: 25 });
    sim.drainEvents();

    // Long fast ride 0 -> 4 reaches high speed before stopping
    sim.setTargetFloor(4);
    advance(sim, 2.6);
    const events = sim.drainEvents();
    expect(events.some((e) => e.type === 'egg_broken')).toBe(true);
    // Started at 20, -5 broken egg = 15, then delivered (+15 fast bonus) = 30
    expect(sim.score).toBe(30);
  });

  it('Thief steals 3 coins per floor passed, and Policeman stops the Thief', () => {
    const simUnprotected = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    simUnprotected.score = 30;
    simUnprotected.spawnPassenger({ type: 'thief', originFloor: 0, destFloor: 4, patience: 25 });
    simUnprotected.drainEvents();

    simUnprotected.setTargetFloor(3);
    advance(simUnprotected, 2.4);
    const stolenEvents = simUnprotected.drainEvents().filter((e) => e.type === 'thief_stole');
    expect(stolenEvents.length).toBe(3); // passed floors 1, 2, 3
    expect(simUnprotected.score).toBe(21); // 30 - 9

    // Now with Policeman aboard!
    const simProtected = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    simProtected.score = 30;
    simProtected.spawnPassenger({ type: 'thief', originFloor: 0, destFloor: 4, patience: 25 });
    simProtected.spawnPassenger({ type: 'policeman', originFloor: 0, destFloor: 4, patience: 25 });
    simProtected.drainEvents();

    simProtected.setTargetFloor(3);
    advance(simProtected, 2.4);
    const events = simProtected.drainEvents();
    expect(events.some((e) => e.type === 'thief_stole')).toBe(false);
    expect(events.some((e) => e.type === 'thief_blocked')).toBe(true);
    expect(simProtected.score).toBe(30);
  });

  it('VIP has short patience and awards triple reward', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    const vip = sim.spawnPassenger({ type: 'vip', originFloor: 0, destFloor: 1 })!;
    expect(vip.maxPatience).toBe(BALANCE.vipPatienceSec);

    sim.setTargetFloor(1);
    advance(sim, 1.5);
    // (10 + 5 fast bonus) * 3 VIP = 45 coins on combo x1
    expect(sim.score).toBe(45);
  });
});

describe('Random events', () => {
  it('warns 2 seconds before activating and expires cleanly', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    sim.triggerRandomEvent('stuck_button');
    expect(sim.activeEvent?.phase).toBe('warning');
    expect(sim.activeEvent?.timer).toBe(2.0);
    expect(sim.drainEvents().some((e) => e.type === 'event_warning')).toBe(true);

    // After 2.1s, event activates
    advance(sim, 2.1);
    expect(sim.activeEvent?.phase).toBe('active');
    expect(sim.drainEvents().some((e) => e.type === 'event_started')).toBe(true);

    // After 8.1s, stuck_button ends
    advance(sim, 8.1);
    expect(sim.activeEvent).toBeNull();
    expect(sim.drainEvents().some((e) => e.type === 'event_ended')).toBe(true);
  });

  it('Party Floor spawns extra passengers and doubles delivery coins', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.5 });
    sim.triggerRandomEvent('party_floor', 1);
    advance(sim, 2.1); // warning -> active on floor 1
    expect(sim.getWaitingOnFloor(1).length).toBe(2);

    // Deliver a resident to floor 1 while Party Floor is active
    sim.spawnPassenger({ type: 'resident', originFloor: 0, destFloor: 1, patience: 25 });
    sim.setTargetFloor(1);
    advance(sim, 1.6);
    // (10 + 5 fast) * 2 party = 30
    expect(sim.score).toBe(30);
  });
});

describe('SaveManager', () => {
  it('persists versioned save data, seen passengers, and resets cleanly', () => {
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
    mgr.markPassengerSeen('shy_genie');
    mgr.updateSettings({ language: 'en', reducedMotion: true });

    expect(store.has(SAVE_STORAGE_KEY)).toBe(true);

    const mgr2 = new SaveManager(fakeStorage);
    expect(mgr2.get().bestScore).toBe(120);
    expect(mgr2.get().coins).toBe(120);
    expect(mgr2.get().seenPassengers).toContain('shy_genie');
    expect(mgr2.get().settings.language).toBe('en');
    expect(mgr2.get().settings.reducedMotion).toBe(true);

    mgr2.reset();
    expect(mgr2.get().bestScore).toBe(0);
    expect(mgr2.get().settings.language).toBe('ar');
  });

  it('unlocks all 4 special floors via earned delivery milestones and persists them', () => {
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
    expect(mgr.get().unlockedFloors).toEqual([]);

    // 9 deliveries: none unlocked yet
    const r1 = mgr.recordRun(90, 9);
    expect(r1.newlyUnlockedFloors).toEqual([]);
    expect(mgr.get().unlockedFloors).toEqual([]);

    // +1 delivery = 10 total -> unlocks rooftop_farm
    const r2 = mgr.recordRun(15, 1);
    expect(r2.newlyUnlockedFloors).toEqual(['rooftop_farm']);
    expect(mgr.get().unlockedFloors).toEqual(['rooftop_farm']);

    // +15 deliveries = 25 total -> unlocks underwater
    const r3 = mgr.recordRun(200, 15);
    expect(r3.newlyUnlockedFloors).toEqual(['underwater']);

    // +45 deliveries = 70 total -> unlocks space and ghost_attic
    const r4 = mgr.recordRun(600, 45);
    expect(r4.newlyUnlockedFloors).toEqual(['space', 'ghost_attic']);
    expect(mgr.get().unlockedFloors).toEqual(['rooftop_farm', 'underwater', 'space', 'ghost_attic']);

    // Reload from storage and confirm persistence
    const mgr2 = new SaveManager(fakeStorage);
    expect(mgr2.get().unlockedFloors).toEqual(['rooftop_farm', 'underwater', 'space', 'ghost_attic']);

    // Reset clears unlocked floors
    mgr2.reset();
    expect(mgr2.get().unlockedFloors).toEqual([]);
  });

  it('persists tutorial completion state and resets cleanly', () => {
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
    expect(mgr.get().tutorialCompleted).toBe(false);

    mgr.setTutorialCompleted(true);
    expect(mgr.get().tutorialCompleted).toBe(true);

    const mgr2 = new SaveManager(fakeStorage);
    expect(mgr2.get().tutorialCompleted).toBe(true);

    mgr2.reset();
    expect(mgr2.get().tutorialCompleted).toBe(false);
  });

  it('freezes patience decay, random events, and auto-spawn during tutorialMode while allowing boarding and delivery', () => {
    const sim = new ElevatorSim({
      autoSpawn: true,
      autoEvents: true,
      tutorialMode: true,
    });
    const p = sim.spawnPassenger({ type: 'resident', originFloor: 1, destFloor: 4, patience: 25 })!;
    sim.drainEvents();

    // Advance 30 seconds in tutorialMode: no patience lost, no strikes, no auto-spawns, no random events
    advance(sim, 30);
    expect(p.patience).toBe(25);
    expect(sim.strikes).toBe(0);
    expect(sim.passengers.length).toBe(1);
    expect(sim.activeEvent).toBeNull();

    // Player can still move, board, and deliver during tutorialMode
    sim.setTargetFloor(1);
    advance(sim, 2.5);
    expect(sim.getAboardPassengers().length).toBe(1);

    sim.setTargetFloor(4);
    advance(sim, 3.0);
    expect(sim.deliveredCount).toBe(1);
    expect(sim.score).toBeGreaterThanOrEqual(10);
  });

  it('supports buying and equipping elevator skins with earned coins only and persists selection', () => {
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
    expect(mgr.get().equippedSkin).toBe('classic_brass');
    expect(mgr.get().unlockedSkins).toEqual(['classic_brass']);

    // Cannot buy royal_velvet (120 coins) with 0 coins
    expect(mgr.buySkin('royal_velvet').ok).toBe(false);
    expect(mgr.buySkin('royal_velvet').reason).toBe('insufficient_coins');

    // Earn 350 coins in a run and buy royal_velvet (120) + bamboo_garden (200)
    mgr.recordRun(350, 12);
    const res1 = mgr.buySkin('royal_velvet');
    expect(res1.ok).toBe(true);
    expect(mgr.get().coins).toBe(230);
    expect(mgr.get().equippedSkin).toBe('royal_velvet');
    expect(mgr.get().unlockedSkins).toContain('royal_velvet');
    expect(mgr.get().unlockedAchievements).toContain('buy_first_skin');

    // Can equip previously owned classic_brass
    expect(mgr.equipSkin('classic_brass')).toBe(true);
    expect(mgr.get().equippedSkin).toBe('classic_brass');

    // Cannot equip unowned skin
    expect(mgr.equipSkin('golden_penthouse')).toBe(false);

    // Persists across reload
    const mgr2 = new SaveManager(fakeStorage);
    expect(mgr2.get().unlockedSkins).toContain('royal_velvet');
    expect(mgr2.get().equippedSkin).toBe('classic_brass');
    expect(mgr2.get().coins).toBe(230);
  });

  it('tracks passenger album unlocks, all 15 achievements, audio settings, and legacy save migration', () => {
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

    // Simulate a legacy Stage 3 save without bestCombo/dailyRunsCompleted/unlockedFloors
    fakeStorage.setItem(
      SAVE_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        coins: 500,
        bestScore: 180,
        totalDelivered: 5,
        seenPassengers: ['resident', 'shy_genie'],
        settings: { music: false, sound: true, vibration: false, language: 'ar', reducedMotion: true },
      }),
    );

    const mgr = new SaveManager(fakeStorage);
    expect(mgr.get().coins).toBe(500);
    expect(mgr.get().bestCombo).toBe(0);
    expect(mgr.get().dailyRunsCompleted).toBe(0);
    expect(mgr.get().settings.music).toBe(false);
    expect(mgr.get().settings.vibration).toBe(false);
    expect(mgr.get().settings.reducedMotion).toBe(true);

    // Encounter remaining passenger types -> unlocks meet_4_passengers & complete_album
    mgr.markPassengerSeen('onion_man');
    mgr.markPassengerSeen('giant');
    expect(mgr.get().unlockedAchievements).toContain('meet_4_passengers');
    mgr.markPassengerSeen('chicken_lady');
    mgr.markPassengerSeen('thief');
    mgr.markPassengerSeen('policeman');
    mgr.markPassengerSeen('vip');
    expect(mgr.get().unlockedAchievements).toContain('complete_album');

    // Record a strong Daily Challenge run -> unlocks score_500, combo_5, daily_player, deliver_50, unlock_first_floor
    const res = mgr.recordRun(550, 50, { maxCombo: 5, isDaily: true });
    expect(res.newlyUnlockedAchievements).toContain('score_500');
    expect(res.newlyUnlockedAchievements).toContain('combo_5');
    expect(res.newlyUnlockedAchievements).toContain('daily_player');
    expect(res.newlyUnlockedAchievements).toContain('deliver_50');
    expect(res.newlyUnlockedAchievements).toContain('unlock_first_floor');

    // Audio toggles persist
    mgr.updateSettings({ music: true, sound: false, vibration: true });
    const mgr2 = new SaveManager(fakeStorage);
    expect(mgr2.get().settings.music).toBe(true);
    expect(mgr2.get().settings.sound).toBe(false);
    expect(mgr2.get().settings.vibration).toBe(true);
  });

  it('supports all 4 in-run power-ups using in-run coins (turbo, calm music, bigger cabin, remove strike)', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false });
    sim.score = 200;
    sim.strikes = 2;

    // 1. Turbo motor (30 coins)
    expect(sim.buyPowerUp('turbo_motor')).toBe(true);
    expect(sim.score).toBe(170);
    expect(sim.turboTimer).toBe(12);

    // 2. Calm music (35 coins) pauses patience decay
    const p = sim.spawnPassenger({ type: 'resident', originFloor: 2, destFloor: 4, patience: 20 })!;
    expect(sim.buyPowerUp('calm_music')).toBe(true);
    expect(sim.score).toBe(135);
    advance(sim, 5);
    expect(p.patience).toBe(20);

    // 3. Bigger cabin (50 coins) expands capacity from 4 to 6
    expect(sim.maxCapacity).toBe(4);
    expect(sim.buyPowerUp('bigger_cabin')).toBe(true);
    expect(sim.score).toBe(85);
    expect(sim.maxCapacity).toBe(6);

    // 4. Remove strike (60 coins) lowers strikes from 2 to 1
    expect(sim.buyPowerUp('remove_strike')).toBe(true);
    expect(sim.score).toBe(25);
    expect(sim.strikes).toBe(1);
  });

  it('offers 1 of 3 run upgrades every 10 deliveries and applies chosen upgrade', () => {
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, rng: () => 0.25 });
    let upgradeEvent: { choices: string[]; milestone: number } | null = null;

    // Deliver 10 residents rapidly from floor 0 -> floor 1
    for (let i = 0; i < 10; i++) {
      sim.spawnPassenger({ type: 'resident', originFloor: 0, destFloor: 1, patience: 25 });
      sim.setTargetFloor(1);
      advance(sim, 2.2);
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'upgrade_choice_ready') {
          upgradeEvent = { choices: ev.choices, milestone: ev.milestone };
        }
      }
      sim.setTargetFloor(0);
      advance(sim, 2.2);
      sim.drainEvents();
    }

    expect(upgradeEvent).not.toBeNull();
    expect(upgradeEvent!.milestone).toBe(10);
    expect(upgradeEvent!.choices.length).toBe(3);
    expect(new Set(upgradeEvent!.choices).size).toBe(3);

    sim.applyRunUpgrade('coin_magnet');
    expect(sim.runBonusCoins).toBe(5);
    sim.applyRunUpgrade('extra_space');
    expect(sim.maxCapacity).toBe(5);
  });

  it('triggers Genie + VIP triple-coin combo (Genie stays) and Onion Man + Giant chaos combo', () => {
    // 1. Genie + VIP combo
    const sim1 = new ElevatorSim({ autoSpawn: false, autoEvents: false });
    sim1.spawnPassenger({ type: 'shy_genie', originFloor: 0, destFloor: 2, patience: 25 });
    sim1.spawnPassenger({ type: 'vip', originFloor: 0, destFloor: 2, patience: 25 });
    const events1 = sim1.drainEvents();
    expect(events1.some((e) => e.type === 'genie_vanished')).toBe(false);
    expect(events1.some((e) => e.type === 'passenger_combo' && e.comboId === 'genie_vip')).toBe(true);
    expect(sim1.getAboardPassengers().length).toBe(2);

    sim1.setTargetFloor(2);
    advance(sim1, 3.0);
    const deliv1 = sim1.drainEvents().filter((e) => e.type === 'passenger_delivered');
    expect(deliv1.length).toBe(2);
    // Both Genie and VIP earn triple base reward!
    expect(sim1.score).toBeGreaterThanOrEqual(90);

    // 2. Onion Man + Giant chaos combo
    const sim2 = new ElevatorSim({ autoSpawn: false, autoEvents: false });
    sim2.spawnPassenger({ type: 'onion_man', originFloor: 0, destFloor: 1, patience: 25 });
    sim2.spawnPassenger({ type: 'giant', originFloor: 0, destFloor: 1, patience: 25 });
    const events2 = sim2.drainEvents();
    expect(events2.some((e) => e.type === 'passenger_combo' && e.comboId === 'onion_giant')).toBe(true);
  });

  it('defines 30 levels with boss moments every 5 levels, completes levels with 1-3 stars, and catches runaway sheep', async () => {
    const { LEVELS } = await import('../config/gameConfig');
    expect(LEVELS.length).toBe(30);
    expect(LEVELS[4].boss).toBe('wedding_party');
    expect(LEVELS[9].boss).toBe('moving_day');
    expect(LEVELS[14].boss).toBe('runaway_sheep');

    // Complete Level 1 with 0 strikes -> 3 stars
    const sim = new ElevatorSim({ autoSpawn: false, autoEvents: false, levelDef: LEVELS[0] });
    let completed: { level: number; stars: number } | null = null;
    for (let i = 0; i < LEVELS[0].targetDeliveries; i++) {
      sim.spawnPassenger({ type: 'resident', originFloor: 0, destFloor: 1, patience: 25 });
      sim.setTargetFloor(1);
      advance(sim, 2.2);
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'level_complete') completed = { level: ev.level, stars: ev.stars };
      }
      if (!sim.isLevelComplete) {
        sim.setTargetFloor(0);
        advance(sim, 2.2);
        sim.drainEvents();
      }
    }
    expect(completed).toEqual({ level: 1, stars: 3 });

    // Boss Moment: Runaway Sheep caught on its floor awards +40 coins
    const sheepSim = new ElevatorSim({ autoSpawn: false, autoEvents: false, levelDef: LEVELS[14], rng: () => 0.5 });
    sheepSim.triggerBossMoment('runaway_sheep');
    expect(sheepSim.runawaySheepFloor).not.toBeNull();
    const sheepFloor = sheepSim.runawaySheepFloor!;
    sheepSim.setTargetFloor(sheepFloor);
    advance(sheepSim, 3.0);
    const sheepEvs = sheepSim.drainEvents();
    expect(sheepEvs.some((e) => e.type === 'sheep_caught' && e.bonus === 40)).toBe(true);
    expect(sheepSim.score).toBeGreaterThanOrEqual(40);
  });

  it('persists level stars/unlocks and handles offline Daily Missions & Daily Reward across dates', async () => {
    const { getDailyMissionsForDate } = await import('../config/gameConfig');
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
    expect(mgr.get().highestUnlockedLevel).toBe(1);

    const lvlRes = mgr.recordLevelComplete(1, 3);
    expect(lvlRes.bestStars).toBe(3);
    expect(lvlRes.unlockedNext).toBe(true);
    expect(mgr.get().highestUnlockedLevel).toBe(2);
    expect(mgr.get().levelStars[1]).toBe(3);

    // Offline Daily Reward
    const day1 = '2026-12-30';
    const r1 = mgr.claimDailyReward(day1);
    expect(r1.ok).toBe(true);
    expect(r1.coinsAwarded).toBe(55);
    expect(r1.streak).toBe(1);
    // Cannot claim twice same day
    expect(mgr.claimDailyReward(day1).ok).toBe(false);

    // Offline Daily Missions for day1
    const missions = getDailyMissionsForDate(day1);
    expect(missions.length).toBe(3);
    mgr.recordDailyProgress({ deliveries: 30, runScore: 200, maxCombo: 4, powerups: 2, runs: 3 }, day1);
    const mClaim = mgr.claimDailyMission(missions[0].id, day1);
    expect(mClaim.ok).toBe(true);
    expect(mClaim.coinsAwarded).toBe(missions[0].reward);
    expect(mgr.claimDailyMission(missions[0].id, day1).ok).toBe(false);

    // Next day resets daily reward & mission claims while preserving streak & coins
    const day2 = '2026-12-31';
    const r2 = mgr.claimDailyReward(day2);
    expect(r2.ok).toBe(true);
    expect(r2.streak).toBe(2);
    expect(r2.coinsAwarded).toBe(70);
  });

  it('verifies all 8 elevator skins, duplicate purchase guard, and all 15 achievement locked/unlocked progress states', async () => {
    const { ELEVATOR_SKINS, ACHIEVEMENTS } = await import('../config/gameConfig');
    expect(ELEVATOR_SKINS.length).toBe(8);
    expect(ACHIEVEMENTS.length).toBe(15);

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
    // Initial state: only classic_brass unlocked, 7 locked
    expect(mgr.get().unlockedSkins).toEqual(['classic_brass']);
    expect(mgr.buySkin('classic_brass')).toEqual({ ok: false, reason: 'already_owned' });

    // Fund with earned run coins and purchase 3 more skins (total 4 owned -> unlocks own_4_skins)
    mgr.recordRun(2000, 20);
    for (const skin of ELEVATOR_SKINS.slice(1, 4)) {
      const res = mgr.buySkin(skin.id);
      expect(res.ok).toBe(true);
      expect(mgr.get().equippedSkin).toBe(skin.id);
    }
    expect(mgr.get().unlockedSkins.length).toBe(4);
    expect(mgr.get().unlockedAchievements).toContain('buy_first_skin');
    expect(mgr.get().unlockedAchievements).toContain('own_4_skins');

    // Every achievement reports valid numeric progress, target > 0, and boolean unlocked state
    for (const ach of ACHIEVEMENTS) {
      const prog = mgr.getAchievementProgress(ach.id);
      expect(prog.current).toBeGreaterThanOrEqual(0);
      expect(prog.target).toBeGreaterThan(0);
      expect(typeof prog.unlocked).toBe('boolean');
    }

    // Reloading from storage preserves all purchased skins, equipped skin, and unlocked achievements
    const reloaded = new SaveManager(fakeStorage);
    expect(reloaded.get().unlockedSkins.length).toBe(4);
    expect(reloaded.get().equippedSkin).toBe(ELEVATOR_SKINS[3].id);
    expect(reloaded.get().unlockedAchievements).toContain('own_4_skins');
  });
});




