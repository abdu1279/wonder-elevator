export const PALETTE = {
  navy: 0x23324d,
  navyHex: '#23324D',
  navyDeep: 0x182338,
  navyDeepHex: '#182338',
  cream: 0xfff3dc,
  creamHex: '#FFF3DC',
  coral: 0xf26b5b,
  coralHex: '#F26B5B',
  gold: 0xf2b441,
  goldHex: '#F2B441',
  teal: 0x2a9d8f,
  tealHex: '#2A9D8F',
  white: 0xffffff,
  whiteHex: '#FFFFFF',
  darkText: '#1D293F',
} as const;

export const LAYOUT = {
  width: 1080,
  height: 1920,
  hudHeight: 144,
  roofY: 160,
  buildingLeft: 26,
  buildingRight: 1054,
  buildingWidth: 1028,
  floorHeight: 324,
  floorCountStart: 5,
  shaftCenterX: 540,
  shaftWidth: 248,
  cabWidth: 224,
  cabHeight: 264,
  /** Bottom of floor 1 (index 0) */
  groundY: 1796,
} as const;

export const BALANCE = {
  // Elevator physics (pixels/sec in 1080x1920 logical coordinates)
  elevatorMaxSpeed: 980,
  elevatorAccel: 3200,
  elevatorDecel: 3600,
  elevatorSnapThresholdPx: 6,
  elevatorHighSpeedThreshold: 620,
  doorTransitionSec: 0.3,
  doorMinOpenSec: 0.45,
  dragSensitivity: 1.0,
  dragDeadzonePx: 14,

  // Capacity & floors
  capacity: 4,
  startFloors: 5,
  maxStrikes: 3,

  // Patience (seconds)
  patienceStartSec: 25,
  patienceMinSec: 12,
  patienceDecayPerMin: 2.0,
  vipPatienceSec: 14,
  onionDrainMultiplier: 1.5,

  // Spawning (seconds)
  spawnStartSec: 6.0,
  spawnMinSec: 3.0,
  spawnRampDurationSec: 180,
  maxWaitingPerFloor: 3,
  initialSpawnDelaySec: 1.0,

  // Scoring & combo
  baseDeliveryCoins: 10,
  fastBonusCoins: 5,
  fastBonusPatienceRatio: 0.5,
  comboWindowSec: 6.0,
  maxCombo: 5,
  vipRewardMultiplier: 3,
  chickenEggPenalty: 5,
  thiefStealPerFloor: 3,

  // Random events (seconds)
  eventFirstDelaySec: 22,
  eventIntervalMinSec: 26,
  eventIntervalMaxSec: 36,
  eventWarningSec: 2.0,
  powerCutDurationSec: 10.0,
  partyFloorDurationSec: 12.0,
  stuckButtonDurationSec: 8.0,
  stuckButtonSpeedMult: 0.65,
  partyCoinMultiplier: 2,

  // Day -> Sunset -> Night cycle duration (seconds)
  dayCycleSec: 150,
} as const;

export type RandomEventType = 'power_cut' | 'party_floor' | 'stuck_button';

export type UnlockableFloorId = 'rooftop_farm' | 'underwater' | 'space' | 'ghost_attic';

export interface UnlockableFloorDef {
  id: UnlockableFloorId;
  floorIndex: number;
  requiredDeliveries: number;
  leftTex: string;
  rightTex: string;
  reactionEmoji: string;
  nameAr: string;
  nameEn: string;
}

export const UNLOCKABLE_FLOORS: UnlockableFloorDef[] = [
  {
    id: 'rooftop_farm',
    floorIndex: 4, // Floor 5 (top floor)
    requiredDeliveries: 10,
    leftTex: 'art_room_farm_left',
    rightTex: 'art_room_farm_right',
    reactionEmoji: '🐑',
    nameAr: 'مزرعة السطح',
    nameEn: 'Rooftop Farm',
  },
  {
    id: 'underwater',
    floorIndex: 3, // Floor 4
    requiredDeliveries: 25,
    leftTex: 'art_room_underwater_left',
    rightTex: 'art_room_underwater_right',
    reactionEmoji: '🫧',
    nameAr: 'الطابق البحري',
    nameEn: 'Underwater Floor',
  },
  {
    id: 'space',
    floorIndex: 2, // Floor 3
    requiredDeliveries: 45,
    leftTex: 'art_room_space_left',
    rightTex: 'art_room_space_right',
    reactionEmoji: '🚀',
    nameAr: 'طابق الفضاء',
    nameEn: 'Space Floor',
  },
  {
    id: 'ghost_attic',
    floorIndex: 1, // Floor 2
    requiredDeliveries: 70,
    leftTex: 'art_room_ghost_left',
    rightTex: 'art_room_ghost_right',
    reactionEmoji: '👻',
    nameAr: 'علّية الأشباح',
    nameEn: 'Ghost Attic',
  },
];

export interface FloorTheme {
  id: string;
  floorNumber: number;
  nameAr: string;
  nameEn: string;
  wallColor: number;
  wallAccent: number;
  stripeColor: number;
  floorWood: number;
  rugColor: number;
  trimColor: number;
  style: 'lobby' | 'cozy' | 'kitchen' | 'studio' | 'garden';
}

export const BASE_FLOORS: FloorTheme[] = [
  {
    id: 'floor_1',
    floorNumber: 1,
    nameAr: 'المدخل',
    nameEn: 'Lobby',
    wallColor: 0xf7e6c9,
    wallAccent: 0xe6cda6,
    stripeColor: 0xecd7b5,
    floorWood: 0xb67b4d,
    rugColor: 0x2a9d8f,
    trimColor: 0x23324d,
    style: 'lobby',
  },
  {
    id: 'floor_2',
    floorNumber: 2,
    nameAr: 'غرفة الجلوس',
    nameEn: 'Living Room',
    wallColor: 0xfce7d6,
    wallAccent: 0xf3cbb0,
    stripeColor: 0xf7d8c1,
    floorWood: 0xc28753,
    rugColor: 0xf26b5b,
    trimColor: 0x5c3d2e,
    style: 'cozy',
  },
  {
    id: 'floor_3',
    floorNumber: 3,
    nameAr: 'المطبخ الدافئ',
    nameEn: 'Sunny Kitchen',
    wallColor: 0xdfeff0,
    wallAccent: 0xc3e0e2,
    stripeColor: 0xcfe8ea,
    floorWood: 0xd4a373,
    rugColor: 0xf2b441,
    trimColor: 0x2a9d8f,
    style: 'kitchen',
  },
  {
    id: 'floor_4',
    floorNumber: 4,
    nameAr: 'المرسم والمكتبة',
    nameEn: 'Artist Studio',
    wallColor: 0xf9e5c2,
    wallAccent: 0xeed09a,
    stripeColor: 0xf4dba9,
    floorWood: 0x9c6644,
    rugColor: 0x23324d,
    trimColor: 0x7f4f24,
    style: 'studio',
  },
  {
    id: 'floor_5',
    floorNumber: 5,
    nameAr: 'شرفة النباتات',
    nameEn: 'Botanical Loft',
    wallColor: 0xe4f1e1,
    wallAccent: 0xc7e2c1,
    stripeColor: 0xd6ead1,
    floorWood: 0xb08968,
    rugColor: 0x2a9d8f,
    trimColor: 0x386641,
    style: 'garden',
  },
];

export type PassengerType =
  | 'resident'
  | 'shy_genie'
  | 'onion_man'
  | 'giant'
  | 'chicken_lady'
  | 'thief'
  | 'policeman'
  | 'vip';

export type CharacterSpriteId =
  | 'malePerson'
  | 'femalePerson'
  | 'maleAdventurer'
  | 'femaleAdventurer'
  | 'robot'
  | 'zombie';

export interface PassengerVisualDef {
  type: PassengerType;
  spriteId: CharacterSpriteId;
  tint: number;
  scale: number;
  spaces: number;
  speedMultiplier: number;
  unlockDeliveries: number;
  propBadge: string;
  badgeColor: number;
  nameAr: string;
  nameEn: string;
  ruleAr: string;
  ruleEn: string;
}

export const PASSENGER_ORDER: PassengerType[] = [
  'resident',
  'shy_genie',
  'onion_man',
  'giant',
  'chicken_lady',
  'thief',
  'policeman',
  'vip',
];

export const PASSENGER_VISUALS: Record<PassengerType, PassengerVisualDef> = {
  resident: {
    type: 'resident',
    spriteId: 'malePerson',
    tint: 0xffffff,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    propBadge: '🏠',
    badgeColor: 0x2a9d8f,
    nameAr: 'الساكن',
    nameEn: 'Resident',
    ruleAr: 'راكب ودود بلا شروط خاصة.',
    ruleEn: 'Friendly neighbor with no special rules.',
  },
  shy_genie: {
    type: 'shy_genie',
    spriteId: 'robot',
    tint: 0x7de2d1,
    scale: 0.98,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 2,
    propBadge: '🪔',
    badgeColor: 0x2a9d8f,
    nameAr: 'الجني الخجول',
    nameEn: 'Shy Genie',
    ruleAr: 'يختفي فوراً (بلا مكافأة أو خطأ) إذا ركب معه أحد!',
    ruleEn: 'Vanishes (no reward, no strike) if someone else boards!',
  },
  onion_man: {
    type: 'onion_man',
    spriteId: 'zombie',
    tint: 0xf4d58d,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 5,
    propBadge: '🧅',
    badgeColor: 0x8db54e,
    nameAr: 'رجل البصل',
    nameEn: 'Onion Man',
    ruleAr: 'الركاب الآخرون معه يفقدون صبرهم أسرع بنسبة ٥٠٪!',
    ruleEn: 'Other passengers aboard lose patience 50% faster!',
  },
  giant: {
    type: 'giant',
    spriteId: 'maleAdventurer',
    tint: 0xffd6ba,
    scale: 1.2,
    spaces: 2,
    speedMultiplier: 0.7,
    unlockDeliveries: 8,
    propBadge: '💪',
    badgeColor: 0xe07a5f,
    nameAr: 'العملاق',
    nameEn: 'Giant',
    ruleAr: 'يشغل مكانين ويبطّئ المصعد بنسبة ٣٠٪!',
    ruleEn: 'Takes 2 spaces and slows the elevator by 30%!',
  },
  chicken_lady: {
    type: 'chicken_lady',
    spriteId: 'femalePerson',
    tint: 0xfff0c2,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 11,
    propBadge: '🥚',
    badgeColor: 0xf2b441,
    nameAr: 'سيدة الدجاج',
    nameEn: 'Chicken Lady',
    ruleAr: 'التوقف من سرعة عالية يكسر بيضة: -٥ عملات!',
    ruleEn: 'Stopping from high speed breaks an egg: -5 coins!',
  },
  thief: {
    type: 'thief',
    spriteId: 'maleAdventurer',
    tint: 0x9aa5b8,
    scale: 0.98,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 14,
    propBadge: '💰',
    badgeColor: 0x5c677d,
    nameAr: 'اللص',
    nameEn: 'Thief',
    ruleAr: 'يسرق ٣ عملات عند كل طابق يمر به ما لم يكن الشرطي موجوداً!',
    ruleEn: 'Steals 3 coins per floor passed unless the Policeman is aboard!',
  },
  policeman: {
    type: 'policeman',
    spriteId: 'malePerson',
    tint: 0x7fb3ff,
    scale: 1.02,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 16,
    propBadge: '⭐',
    badgeColor: 0x3b82f6,
    nameAr: 'الشرطي',
    nameEn: 'Policeman',
    ruleAr: 'يوقف اللص ويمنعه من سرقة العملات!',
    ruleEn: 'Stops the Thief from stealing coins!',
  },
  vip: {
    type: 'vip',
    spriteId: 'femaleAdventurer',
    tint: 0xffe082,
    scale: 1.04,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 20,
    propBadge: '👑',
    badgeColor: 0xf2b441,
    nameAr: 'شخصية مهمة',
    nameEn: 'VIP',
    ruleAr: 'مكافأة ٣ أضعاف، لكن صبره قصير جداً!',
    ruleEn: 'Triple reward, but very short patience!',
  },
};

export function floorIndexToY(floorIndex: number, floorCount: number = LAYOUT.floorCountStart): number {
  const clamped = Math.max(0, Math.min(floorCount - 1, floorIndex));
  return LAYOUT.groundY - clamped * LAYOUT.floorHeight;
}

export function yToNearestFloorIndex(y: number, floorCount: number = LAYOUT.floorCountStart): number {
  const raw = Math.round((LAYOUT.groundY - y) / LAYOUT.floorHeight);
  return Math.max(0, Math.min(floorCount - 1, raw));
}
