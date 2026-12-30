import type { Language } from '../i18n/translations';
import {
  ACHIEVEMENTS,
  ELEVATOR_SKINS,
  UNLOCKABLE_FLOORS,
  type AchievementId,
  type PassengerType,
  type UnlockableFloorId,
} from '../config/gameConfig';

export const SAVE_STORAGE_KEY = 'wonder_elevator_save';
export const SAVE_VERSION = 1;

export interface GameSettings {
  music: boolean;
  sound: boolean;
  vibration: boolean;
  language: Language;
  reducedMotion: boolean;
}

export interface SaveData {
  version: number;
  coins: number;
  bestScore: number;
  bestDelivered: number;
  totalDelivered: number;
  totalRuns: number;
  bestCombo: number;
  dailyRunsCompleted: number;
  equippedSkin: string;
  unlockedSkins: string[];
  unlockedFloors: UnlockableFloorId[];
  seenPassengers: PassengerType[];
  unlockedAchievements: string[];
  tutorialCompleted: boolean;
  settings: GameSettings;
}

export function createDefaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    coins: 0,
    bestScore: 0,
    bestDelivered: 0,
    totalDelivered: 0,
    totalRuns: 0,
    bestCombo: 0,
    dailyRunsCompleted: 0,
    equippedSkin: 'classic_brass',
    unlockedSkins: ['classic_brass'],
    unlockedFloors: [],
    seenPassengers: ['resident'],
    unlockedAchievements: [],
    tutorialCompleted: false,
    settings: {
      music: true,
      sound: true,
      vibration: true,
      language: 'ar',
      reducedMotion: false,
    },
  };
}

export function migrateSave(raw: unknown): SaveData {
  const defaults = createDefaultSave();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const obj = raw as Partial<SaveData>;
  const settingsObj = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Partial<GameSettings>;
  const validFloorIds = new Set<string>(UNLOCKABLE_FLOORS.map((f) => f.id));
  const validSkinIds = new Set<string>(ELEVATOR_SKINS.map((s) => s.id));
  const unlockedSkins =
    Array.isArray(obj.unlockedSkins) && obj.unlockedSkins.length > 0
      ? [...new Set(['classic_brass', ...obj.unlockedSkins.filter((s) => typeof s === 'string' && validSkinIds.has(s))])]
      : defaults.unlockedSkins;
  const equippedSkin =
    typeof obj.equippedSkin === 'string' && unlockedSkins.includes(obj.equippedSkin)
      ? obj.equippedSkin
      : defaults.equippedSkin;

  return {
    version: SAVE_VERSION,
    coins: typeof obj.coins === 'number' && Number.isFinite(obj.coins) && obj.coins >= 0 ? Math.floor(obj.coins) : defaults.coins,
    bestScore:
      typeof obj.bestScore === 'number' && Number.isFinite(obj.bestScore) && obj.bestScore >= 0
        ? Math.floor(obj.bestScore)
        : defaults.bestScore,
    bestDelivered:
      typeof obj.bestDelivered === 'number' && Number.isFinite(obj.bestDelivered) && obj.bestDelivered >= 0
        ? Math.floor(obj.bestDelivered)
        : defaults.bestDelivered,
    totalDelivered:
      typeof obj.totalDelivered === 'number' && Number.isFinite(obj.totalDelivered) && obj.totalDelivered >= 0
        ? Math.floor(obj.totalDelivered)
        : defaults.totalDelivered,
    totalRuns:
      typeof obj.totalRuns === 'number' && Number.isFinite(obj.totalRuns) && obj.totalRuns >= 0
        ? Math.floor(obj.totalRuns)
        : defaults.totalRuns,
    bestCombo:
      typeof obj.bestCombo === 'number' && Number.isFinite(obj.bestCombo) && obj.bestCombo >= 0
        ? Math.floor(obj.bestCombo)
        : defaults.bestCombo,
    dailyRunsCompleted:
      typeof obj.dailyRunsCompleted === 'number' && Number.isFinite(obj.dailyRunsCompleted) && obj.dailyRunsCompleted >= 0
        ? Math.floor(obj.dailyRunsCompleted)
        : defaults.dailyRunsCompleted,
    equippedSkin,
    unlockedSkins,
    unlockedFloors: Array.isArray(obj.unlockedFloors)
      ? (obj.unlockedFloors.filter((id) => typeof id === 'string' && validFloorIds.has(id)) as UnlockableFloorId[])
      : defaults.unlockedFloors,
    seenPassengers:
      Array.isArray(obj.seenPassengers) && obj.seenPassengers.length > 0
        ? (obj.seenPassengers as PassengerType[])
        : defaults.seenPassengers,
    unlockedAchievements: Array.isArray(obj.unlockedAchievements) ? [...obj.unlockedAchievements] : defaults.unlockedAchievements,
    tutorialCompleted: Boolean(obj.tutorialCompleted),
    settings: {
      music: typeof settingsObj.music === 'boolean' ? settingsObj.music : defaults.settings.music,
      sound: typeof settingsObj.sound === 'boolean' ? settingsObj.sound : defaults.settings.sound,
      vibration: typeof settingsObj.vibration === 'boolean' ? settingsObj.vibration : defaults.settings.vibration,
      language: settingsObj.language === 'en' ? 'en' : 'ar',
      reducedMotion: typeof settingsObj.reducedMotion === 'boolean' ? settingsObj.reducedMotion : defaults.settings.reducedMotion,
    },
  };
}

export class SaveManager {
  private data: SaveData;

  constructor(private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null = typeof window !== 'undefined' ? window.localStorage : null) {
    this.data = this.load();
  }

  private load(): SaveData {
    if (!this.storage) {
      return createDefaultSave();
    }
    try {
      const text = this.storage.getItem(SAVE_STORAGE_KEY);
      if (!text) return createDefaultSave();
      const parsed: unknown = JSON.parse(text);
      return migrateSave(parsed);
    } catch {
      return createDefaultSave();
    }
  }

  public get(): SaveData {
    return this.data;
  }

  public save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors in restricted environments
    }
  }

  public updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.data.settings = { ...this.data.settings, ...patch };
    this.save();
    return this.data.settings;
  }

  public checkFloorUnlocks(effectiveTotalDelivered: number = this.data.totalDelivered): UnlockableFloorId[] {
    const newlyUnlocked: UnlockableFloorId[] = [];
    for (const floor of UNLOCKABLE_FLOORS) {
      if (
        effectiveTotalDelivered >= floor.requiredDeliveries &&
        !this.data.unlockedFloors.includes(floor.id)
      ) {
        this.data.unlockedFloors.push(floor.id);
        newlyUnlocked.push(floor.id);
      }
    }
    if (newlyUnlocked.length > 0) {
      this.save();
    }
    return newlyUnlocked;
  }

  public recordRun(
    runCoins: number,
    delivered: number,
    options?: { maxCombo?: number; isDaily?: boolean },
  ): {
    isNewBest: boolean;
    newlyUnlockedFloors: UnlockableFloorId[];
    newlyUnlockedAchievements: AchievementId[];
  } {
    this.data.totalRuns += 1;
    this.data.totalDelivered += delivered;
    this.data.coins += Math.max(0, runCoins);
    const isNewBest = runCoins > this.data.bestScore;
    if (isNewBest) {
      this.data.bestScore = runCoins;
    }
    if (delivered > this.data.bestDelivered) {
      this.data.bestDelivered = delivered;
    }
    if (options?.maxCombo && options.maxCombo > this.data.bestCombo) {
      this.data.bestCombo = options.maxCombo;
    }
    if (options?.isDaily) {
      this.data.dailyRunsCompleted += 1;
    }
    const newlyUnlockedFloors = this.checkFloorUnlocks(this.data.totalDelivered);
    const newlyUnlockedAchievements = this.checkAchievements({
      totalDelivered: this.data.totalDelivered,
      runScore: runCoins,
      runMaxCombo: options?.maxCombo ?? this.data.bestCombo,
    });
    this.save();
    return { isNewBest, newlyUnlockedFloors, newlyUnlockedAchievements };
  }

  public buySkin(skinId: string): {
    ok: boolean;
    reason?: 'already_owned' | 'not_found' | 'insufficient_coins';
    newlyUnlockedAchievements?: AchievementId[];
  } {
    const skin = ELEVATOR_SKINS.find((s) => s.id === skinId);
    if (!skin) return { ok: false, reason: 'not_found' };
    if (this.data.unlockedSkins.includes(skinId)) return { ok: false, reason: 'already_owned' };
    if (this.data.coins < skin.price) return { ok: false, reason: 'insufficient_coins' };

    this.data.coins -= skin.price;
    this.data.unlockedSkins.push(skinId);
    this.data.equippedSkin = skinId;
    const newlyUnlockedAchievements = this.checkAchievements();
    this.save();
    return { ok: true, newlyUnlockedAchievements };
  }

  public equipSkin(skinId: string): boolean {
    if (!this.data.unlockedSkins.includes(skinId)) return false;
    this.data.equippedSkin = skinId;
    this.save();
    return true;
  }

  public getAchievementProgress(
    id: AchievementId,
    overrides?: { totalDelivered?: number; runScore?: number; runMaxCombo?: number },
  ): { current: number; target: number; unlocked: boolean } {
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    const target = def?.target ?? 1;
    const unlocked = this.data.unlockedAchievements.includes(id);

    const totalDelivered = Math.max(this.data.totalDelivered, overrides?.totalDelivered ?? 0);
    const bestScore = Math.max(this.data.bestScore, overrides?.runScore ?? 0);
    const bestCombo = Math.max(this.data.bestCombo, overrides?.runMaxCombo ?? 0);

    let current = 0;
    switch (id) {
      case 'first_delivery':
      case 'deliver_10':
      case 'deliver_50':
      case 'deliver_150':
        current = totalDelivered;
        break;
      case 'score_200':
      case 'score_500':
        current = bestScore;
        break;
      case 'combo_3':
      case 'combo_5':
        current = bestCombo;
        break;
      case 'unlock_first_floor':
      case 'unlock_all_floors':
        current = this.data.unlockedFloors.length;
        break;
      case 'buy_first_skin':
      case 'own_4_skins':
        current = this.data.unlockedSkins.length;
        break;
      case 'meet_4_passengers':
      case 'complete_album':
        current = this.data.seenPassengers.length;
        break;
      case 'daily_player':
        current = this.data.dailyRunsCompleted;
        break;
    }

    return { current: Math.min(current, target), target, unlocked };
  }

  public checkAchievements(overrides?: {
    totalDelivered?: number;
    runScore?: number;
    runMaxCombo?: number;
  }): AchievementId[] {
    const newlyUnlocked: AchievementId[] = [];
    for (const ach of ACHIEVEMENTS) {
      if (this.data.unlockedAchievements.includes(ach.id)) continue;
      const prog = this.getAchievementProgress(ach.id, overrides);
      if (prog.current >= prog.target) {
        this.data.unlockedAchievements.push(ach.id);
        newlyUnlocked.push(ach.id);
      }
    }
    if (newlyUnlocked.length > 0) {
      this.save();
    }
    return newlyUnlocked;
  }

  public markPassengerSeen(type: PassengerType): boolean {
    if (this.data.seenPassengers.includes(type)) return false;
    this.data.seenPassengers.push(type);
    this.checkAchievements();
    this.save();
    return true;
  }

  public setTutorialCompleted(completed = true): void {
    this.data.tutorialCompleted = completed;
    this.save();
  }

  public reset(): SaveData {
    this.data = createDefaultSave();
    if (this.storage) {
      try {
        this.storage.removeItem(SAVE_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
    this.save();
    return this.data;
  }
}

export const saveManager = new SaveManager();
