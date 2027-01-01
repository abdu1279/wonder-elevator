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
  maxFloors: 12,
  maxStrikes: 3,

  // Patience (seconds) — fair but much harder as run goes on
  patienceStartSec: 22,
  patienceMinSec: 10,
  patienceDecayPerMin: 2.8,
  vipPatienceSec: 12,
  grandmaPatienceSec: 34,
  deliveryManPatienceSec: 14,
  onionDrainMultiplier: 1.5,

  // Spawning (seconds) — ramps faster
  spawnStartSec: 5.4,
  spawnMinSec: 2.2,
  spawnRampDurationSec: 140,
  maxWaitingPerFloor: 3,
  initialSpawnDelaySec: 0.9,

  // Scoring & combo — fewer coins per delivery, tighter combo
  baseDeliveryCoins: 6,
  fastBonusCoins: 3,
  fastBonusPatienceRatio: 0.5,
  comboWindowSec: 4.8,
  maxCombo: 5,
  vipChance: 0.05,
  vipRewardMultiplier: 3,
  deliveryManRewardMultiplier: 2,
  astronautRewardMultiplier: 2.5,
  grandmaTipCoins: 8,
  grandmaBoardDelaySec: 0.9,
  chickenEggPenalty: 6,
  chefCakePenalty: 10,
  thiefStealPerFloor: 12,
  diverSlidePx: 44,

  // Random events (seconds)
  eventFirstDelaySec: 20,
  eventIntervalMinSec: 22,
  eventIntervalMaxSec: 32,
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
    requiredDeliveries: 135,
    leftTex: 'art_room_space_left',
    rightTex: 'art_room_space_right',
    reactionEmoji: '🚀',
    nameAr: 'طابق الفضاء',
    nameEn: 'Space Floor',
  },
  {
    id: 'ghost_attic',
    floorIndex: 1, // Floor 2
    requiredDeliveries: 210,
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
  | 'grandma'
  | 'shy_genie'
  | 'delivery_man'
  | 'onion_man'
  | 'chicken_lady'
  | 'balloon_kid'
  | 'giant'
  | 'chef'
  | 'thief'
  | 'policeman'
  | 'diver'
  | 'astronaut'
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
  unlockScore: number;
  propBadge: string;
  badgeColor: number;
  nameAr: string;
  nameEn: string;
  ruleAr: string;
  ruleEn: string;
  bioAr: string;
  bioEn: string;
}

export const PASSENGER_ORDER: PassengerType[] = [
  'resident',
  'grandma',
  'shy_genie',
  'delivery_man',
  'onion_man',
  'chicken_lady',
  'balloon_kid',
  'giant',
  'chef',
  'thief',
  'policeman',
  'diver',
  'astronaut',
  'vip',
];

export const PASSENGER_UNLOCK_SCORES: Record<PassengerType, number> = {
  resident: 0,
  grandma: 300,
  shy_genie: 800,
  delivery_man: 4500,
  onion_man: 8500,
  chicken_lady: 13500,
  balloon_kid: 19500,
  giant: 27000,
  chef: 36000,
  thief: 46500,
  policeman: 58500,
  diver: 72000,
  astronaut: 87000,
  vip: 105000,
};

export const FLOOR_COUNT_UNLOCKS: { floors: number; requiredScore: number }[] = [
  { floors: 5, requiredScore: 0 },
  { floors: 6, requiredScore: 500 },
  { floors: 7, requiredScore: 1400 },
  { floors: 8, requiredScore: 9000 },
  { floors: 9, requiredScore: 16500 },
  { floors: 10, requiredScore: 27000 },
  { floors: 11, requiredScore: 42000 },
  { floors: 12, requiredScore: 63000 },
];

export function getUnlockedFloorCount(lifetimeScore: number): number {
  let floors = 5;
  for (const step of FLOOR_COUNT_UNLOCKS) {
    if (lifetimeScore >= step.requiredScore) floors = step.floors;
  }
  return floors;
}

export function getUnlockedPassengerTypes(lifetimeScore: number): PassengerType[] {
  return PASSENGER_ORDER.filter((t) => lifetimeScore >= PASSENGER_UNLOCK_SCORES[t]);
}

export const PASSENGER_VISUALS: Record<PassengerType, PassengerVisualDef> = {
  resident: {
    type: 'resident',
    spriteId: 'malePerson',
    tint: 0xffffff,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 0,
    propBadge: '☕',
    badgeColor: 0x2a9d8f,
    nameAr: 'الساكن',
    nameEn: 'Resident',
    ruleAr: 'راكب ودود بلا شروط خاصة.',
    ruleEn: 'Friendly neighbor with no special rules.',
    bioAr: 'دائماً ينسى مفاتيحه في الشقة ويبتسم رغم ذلك!',
    bioEn: 'Always forgets their keys upstairs and still smiles about it!',
  },
  grandma: {
    type: 'grandma',
    spriteId: 'femalePerson',
    tint: 0xffffff,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 300,
    propBadge: '🧶',
    badgeColor: 0x9b72cf,
    nameAr: 'الجدة',
    nameEn: 'Grandma',
    ruleAr: 'تركب ببطء، صبرها طويل جداً، وتمنح بقشيشاً ممتازاً (+8)!',
    ruleEn: 'Boards slowly, very patient, gives a generous +8 tip!',
    bioAr: 'تأخذ وقتها في الصعود... لكنها دائماً تضع حلوى وبقشيشاً في يدك!',
    bioEn: 'Takes her sweet time boarding... and always slips you a generous tip!',
  },
  shy_genie: {
    type: 'shy_genie',
    spriteId: 'femaleAdventurer',
    tint: 0x7de2d1,
    scale: 0.98,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 800,
    propBadge: '🪔',
    badgeColor: 0x2a9d8f,
    nameAr: 'الجني الخجول',
    nameEn: 'Shy Genie',
    ruleAr: 'لا يختفي أبداً! إذا ركب مصعداً فارغاً ينتظر الآخرون حتى ينزل.',
    ruleEn: 'Never vanishes! If he boards an empty cab, others wait until he exits.',
    bioAr: 'يخجل من الزحام إذا بدأ الرحلة وحده... لكنه يركب عادي لو كان المصعد فيه ناس!',
    bioEn: 'If he gets a private cab, nobody else can board until he leaves!',
  },
  delivery_man: {
    type: 'delivery_man',
    spriteId: 'maleAdventurer',
    tint: 0xffffff,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 4500,
    propBadge: '📦',
    badgeColor: 0xf26b5b,
    nameAr: 'عامل التوصيل',
    nameEn: 'Delivery Man',
    ruleAr: 'صبره قصير جداً لكنه يمنح مكافأة مضاعفة (2×)!',
    ruleEn: 'Short patience, but pays double reward (2×)!',
    bioAr: 'عنده 20 طرداً في الشاحنة وكل ثانية تفرق معه!',
    bioEn: 'Has 20 parcels waiting in his van — every second counts!',
  },
  onion_man: {
    type: 'onion_man',
    spriteId: 'malePerson',
    tint: 0xf4d58d,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 8500,
    propBadge: '🧅',
    badgeColor: 0x8db54e,
    nameAr: 'رجل البصل',
    nameEn: 'Onion Man',
    ruleAr: 'الركاب الآخرون معه يفقدون صبرهم أسرع بنسبة 50٪!',
    ruleEn: 'Other passengers aboard lose patience 50% faster!',
    bioAr: 'يحب طبخ البصل المشوي ويستغرب لماذا يبكي الجميع حوله!',
    bioEn: 'Loves grilled onions and wonders why everyone around him cries!',
  },
  chicken_lady: {
    type: 'chicken_lady',
    spriteId: 'femalePerson',
    tint: 0xfff0c2,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 13500,
    propBadge: '🥚',
    badgeColor: 0xf2b441,
    nameAr: 'سيدة الدجاج',
    nameEn: 'Chicken Lady',
    ruleAr: 'التوقف من سرعة عالية يكسر بيضة: -6 عملات!',
    ruleEn: 'Stopping from high speed breaks an egg: -6 coins!',
    bioAr: 'تحمل سلة بيض طازج ولا تحب الفرامل المفاجئة أبداً!',
    bioEn: 'Carries fresh eggs everywhere and hates sudden brakes!',
  },
  balloon_kid: {
    type: 'balloon_kid',
    spriteId: 'femaleAdventurer',
    tint: 0xffffff,
    scale: 0.94,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 19500,
    propBadge: '🎈',
    badgeColor: 0xf26b5b,
    nameAr: 'طفل البالون',
    nameEn: 'Balloon Kid',
    ruleAr: 'يضغط زر طابق إضافي عشوائي ويجب أن يتوقف المصعد فيه!',
    ruleEn: 'Presses an extra floor button — the elevator must stop there!',
    bioAr: 'يعشق ضغط الأزرار المضيئة ومشاهدة بالوناته تطير!',
    bioEn: 'Cannot resist pressing extra shiny buttons while holding balloons!',
  },
  giant: {
    type: 'giant',
    spriteId: 'malePerson',
    tint: 0xffd6ba,
    scale: 1.2,
    spaces: 2,
    speedMultiplier: 0.7,
    unlockDeliveries: 0,
    unlockScore: 27000,
    propBadge: '💪',
    badgeColor: 0xe07a5f,
    nameAr: 'العملاق',
    nameEn: 'Giant',
    ruleAr: 'يشغل مكانين ويبطّئ المصعد بنسبة 30٪!',
    ruleEn: 'Takes 2 spaces and slows the elevator by 30%!',
    bioAr: 'يرفع الأثقال يومياً ويجعل كابل المصعد يتصبب عرقاً!',
    bioEn: 'Lifts weights daily and makes the elevator cable sweat!',
  },
  chef: {
    type: 'chef',
    spriteId: 'malePerson',
    tint: 0xffffff,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 36000,
    propBadge: '🎂',
    badgeColor: 0xf26b5b,
    nameAr: 'الشيف',
    nameEn: 'Chef',
    ruleAr: 'يحمل كعكة فاخرة! التوقف المفاجئ يفسدها (-10 عملات)!',
    ruleEn: 'Carries a fancy cake! Hard stops ruin it (-10 coins)!',
    bioAr: 'قضى 4 ساعات في تزيين الكعكة... إياك والفرملة القوية!',
    bioEn: 'Spent 4 hours frosting that cake — brake gently!',
  },
  thief: {
    type: 'thief',
    spriteId: 'maleAdventurer',
    tint: 0x9aa5b8,
    scale: 0.98,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 46500,
    propBadge: '💰',
    badgeColor: 0x5c677d,
    nameAr: 'اللص',
    nameEn: 'Thief',
    ruleAr: 'يسرق 12 عملة عند كل طابق يمر به ما لم يكن الشرطي موجوداً!',
    ruleEn: 'Steals 12 coins per floor passed unless the Policeman is aboard!',
    bioAr: 'يتظاهر بأنه يربط حذاءه بينما يفرّغ الجيوب بسرعة البرق!',
    bioEn: 'Pretends to tie his shoelaces while emptying pockets fast!',
  },
  policeman: {
    type: 'policeman',
    spriteId: 'malePerson',
    tint: 0x7fb3ff,
    scale: 1.02,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 58500,
    propBadge: '⭐',
    badgeColor: 0x3b82f6,
    nameAr: 'الشرطي',
    nameEn: 'Policeman',
    ruleAr: 'يوقف اللص ويمنعه من سرقة العملات!',
    ruleEn: 'Stops the Thief from stealing coins!',
    bioAr: 'يعرف كل طوابق العمارة عن ظهر قلب ولا يفوته أي لص!',
    bioEn: 'Knows every floor by heart and never lets a thief slip by!',
  },
  diver: {
    type: 'diver',
    spriteId: 'maleAdventurer',
    tint: 0xffffff,
    scale: 1.0,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 72000,
    propBadge: '🤿',
    badgeColor: 0x2a9d8f,
    nameAr: 'الغواص',
    nameEn: 'Diver',
    ruleAr: 'يبلّل المصعد بالماء فينزلق المصعد قليلاً عند التوقف!',
    ruleEn: 'Makes the cabin wet — the elevator slides slightly when stopping!',
    bioAr: 'جاء مباشرة من المسبح بزعانفه... والأرضية أصبحت زلقة!',
    bioEn: 'Came straight from the pool — now the elevator brakes slide!',
  },
  astronaut: {
    type: 'astronaut',
    spriteId: 'malePerson',
    tint: 0xffffff,
    scale: 1.02,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 87000,
    propBadge: '🚀',
    badgeColor: 0x3b82f6,
    nameAr: 'رائد الفضاء',
    nameEn: 'Astronaut',
    ruleAr: 'يتجه فقط إلى الطوابق العالية ويمنح مكافأة كبيرة (2.5×)!',
    ruleEn: 'Only goes to high floors and pays a huge 2.5× reward!',
    bioAr: 'لا يرضى إلا بأعلى الطوابق... أقرب ما يكون للنجوم!',
    bioEn: 'Only rides to the highest floors — closest to the stars!',
  },
  vip: {
    type: 'vip',
    spriteId: 'maleAdventurer',
    tint: 0xffe082,
    scale: 1.04,
    spaces: 1,
    speedMultiplier: 1.0,
    unlockDeliveries: 0,
    unlockScore: 105000,
    propBadge: '👑',
    badgeColor: 0xf2b441,
    nameAr: 'شخصية مهمة',
    nameEn: 'VIP',
    ruleAr: 'نادر جداً (5٪)! مكافأة 3 أضعاف لكن صبره قصير!',
    ruleEn: 'Very rare (5%)! Triple reward, very short patience!',
    bioAr: 'يدفع بسخاء ملكي... لكنه ينظر لساعته كل ثانيتين!',
    bioEn: 'Tips like royalty... while checking their watch every two seconds!',
  },
};

export interface ElevatorSkinDef {
  id: string;
  price: number;
  icon: string;
  nameAr: string;
  nameEn: string;
  wallColor: number;
  panelColor: number;
  wainscotColor: number;
  frameColor: number;
  trimColor: number;
  doorColor: number;
  carpetColor: number;
}

export const ELEVATOR_SKINS: ElevatorSkinDef[] = [
  {
    id: 'classic_brass',
    price: 0,
    icon: '🛎️',
    nameAr: 'النحاس الكلاسيكي',
    nameEn: 'Classic Brass',
    wallColor: 0xfff3dc,
    panelColor: 0xf7e6c4,
    wainscotColor: 0xa66b43,
    frameColor: 0x23324d,
    trimColor: 0xf2b441,
    doorColor: 0x2d4063,
    carpetColor: 0xf26b5b,
  },
  {
    id: 'royal_velvet',
    price: 120,
    icon: '👑',
    nameAr: 'المخمل الملكي',
    nameEn: 'Royal Velvet',
    wallColor: 0xffe8e2,
    panelColor: 0x7c1d32,
    wainscotColor: 0x4d1020,
    frameColor: 0x3b0d19,
    trimColor: 0xffd166,
    doorColor: 0x5c1426,
    carpetColor: 0xf2b441,
  },
  {
    id: 'bamboo_garden',
    price: 200,
    icon: '🎋',
    nameAr: 'حديقة الخيزران',
    nameEn: 'Bamboo Garden',
    wallColor: 0xeef7e4,
    panelColor: 0xd9ecc8,
    wainscotColor: 0x6b8f53,
    frameColor: 0x2d4a33,
    trimColor: 0xb7d98b,
    doorColor: 0x3d6644,
    carpetColor: 0x2a9d8f,
  },
  {
    id: 'ocean_sub',
    price: 320,
    icon: '⚓',
    nameAr: 'غواصة الأعماق',
    nameEn: 'Ocean Sub',
    wallColor: 0xd8f3f7,
    panelColor: 0xb6e3eb,
    wainscotColor: 0x1d6f85,
    frameColor: 0x123a4a,
    trimColor: 0xf4a261,
    doorColor: 0x1a5366,
    carpetColor: 0xe76f51,
  },
  {
    id: 'neon_arcade',
    price: 450,
    icon: '🕹️',
    nameAr: 'أركيد النيون',
    nameEn: 'Neon Arcade',
    wallColor: 0x2b234d,
    panelColor: 0x1d1738,
    wainscotColor: 0x4e2a84,
    frameColor: 0x130e26,
    trimColor: 0x00f5d4,
    doorColor: 0x331f5c,
    carpetColor: 0xff4d9d,
  },
  {
    id: 'cosmic_chrome',
    price: 600,
    icon: '🚀',
    nameAr: 'الكروم الفضائي',
    nameEn: 'Cosmic Chrome',
    wallColor: 0xe8edf5,
    panelColor: 0xcbd5e1,
    wainscotColor: 0x475569,
    frameColor: 0x1e293b,
    trimColor: 0x38bdf8,
    doorColor: 0x334155,
    carpetColor: 0x6366f1,
  },
  {
    id: 'haunted_manor',
    price: 750,
    icon: '🕯️',
    nameAr: 'القصر المسكون',
    nameEn: 'Haunted Manor',
    wallColor: 0x3c2c4a,
    panelColor: 0x2c2038,
    wainscotColor: 0x1e1526,
    frameColor: 0x160e1f,
    trimColor: 0xff9f1c,
    doorColor: 0x352545,
    carpetColor: 0x9b5de5,
  },
  {
    id: 'golden_penthouse',
    price: 1000,
    icon: '✨',
    nameAr: 'الجناح الذهبي',
    nameEn: 'Golden Penthouse',
    wallColor: 0xfff8dc,
    panelColor: 0xffecb3,
    wainscotColor: 0xd49b27,
    frameColor: 0x5c3d08,
    trimColor: 0xffe066,
    doorColor: 0xb88014,
    carpetColor: 0xf26b5b,
  },
];

export type AchievementId =
  | 'first_delivery'
  | 'deliver_10'
  | 'deliver_50'
  | 'deliver_150'
  | 'score_200'
  | 'score_500'
  | 'combo_3'
  | 'combo_5'
  | 'unlock_first_floor'
  | 'unlock_all_floors'
  | 'buy_first_skin'
  | 'own_4_skins'
  | 'meet_4_passengers'
  | 'complete_album'
  | 'daily_player';

export interface AchievementDef {
  id: AchievementId;
  icon: string;
  target: number;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_delivery',
    icon: '🛎️',
    target: 1,
    nameAr: 'أول توصيلة',
    nameEn: 'First Delivery',
    descAr: 'أوصل أول راكب بنجاح',
    descEn: 'Deliver your first passenger',
  },
  {
    id: 'deliver_10',
    icon: '🚀',
    target: 10,
    nameAr: 'ساعي نشيط',
    nameEn: 'Busy Operator',
    descAr: 'أوصل 10 ركاب إجمالاً',
    descEn: 'Deliver 10 passengers total',
  },
  {
    id: 'deliver_50',
    icon: '🏅',
    target: 50,
    nameAr: 'بطل المبنى',
    nameEn: 'Building Hero',
    descAr: 'أوصل 50 راكباً إجمالاً',
    descEn: 'Deliver 50 passengers total',
  },
  {
    id: 'deliver_150',
    icon: '🏆',
    target: 150,
    nameAr: 'أسطورة المصعد',
    nameEn: 'Elevator Legend',
    descAr: 'أوصل 150 راكباً إجمالاً',
    descEn: 'Deliver 150 passengers total',
  },
  {
    id: 'score_200',
    icon: '🪙',
    target: 200,
    nameAr: 'حصّالة ذهبية',
    nameEn: 'Golden Piggybank',
    descAr: 'اجمع 200 عملة في جولة واحدة',
    descEn: 'Score 200 coins in a single run',
  },
  {
    id: 'score_500',
    icon: '💎',
    target: 500,
    nameAr: 'نجم الأسانسير',
    nameEn: 'Elevator Star',
    descAr: 'اجمع 500 عملة في جولة واحدة',
    descEn: 'Score 500 coins in a single run',
  },
  {
    id: 'combo_3',
    icon: '⚡',
    target: 3,
    nameAr: 'إيقاع سريع',
    nameEn: 'Fast Rhythm',
    descAr: 'حقق سلسلة كومبو x3',
    descEn: 'Reach a x3 delivery combo',
  },
  {
    id: 'combo_5',
    icon: '🔥',
    target: 5,
    nameAr: 'كومبو ناري!',
    nameEn: 'Max Combo x5',
    descAr: 'حقق أعلى كومبو x5',
    descEn: 'Reach the maximum x5 combo',
  },
  {
    id: 'unlock_first_floor',
    icon: '🐑',
    target: 1,
    nameAr: 'مزارع السطح',
    nameEn: 'Rooftop Farmer',
    descAr: 'افتح أول طابق خاص',
    descEn: 'Unlock your first special floor',
  },
  {
    id: 'unlock_all_floors',
    icon: '🌌',
    target: 4,
    nameAr: 'مستكشف العجايب',
    nameEn: 'Wonder Explorer',
    descAr: 'افتح جميع الطوابق الخاصة الأربعة',
    descEn: 'Unlock all 4 special floors',
  },
  {
    id: 'buy_first_skin',
    icon: '🎨',
    target: 2,
    nameAr: 'أناقة المصعد',
    nameEn: 'Fresh Coat',
    descAr: 'اشترِ أول تصميم للمصعد بالعملات',
    descEn: 'Buy your first elevator skin with coins',
  },
  {
    id: 'own_4_skins',
    icon: '✨',
    target: 4,
    nameAr: 'جامع التصاميم',
    nameEn: 'Skin Collector',
    descAr: 'امتلك 4 تصاميم للمصعد',
    descEn: 'Own 4 different elevator skins',
  },
  {
    id: 'meet_4_passengers',
    icon: '📖',
    target: 4,
    nameAr: 'وجوه جديدة',
    nameEn: 'New Faces',
    descAr: 'قابل 4 أنواع مختلفة من الركاب',
    descEn: 'Encounter 4 different passenger types',
  },
  {
    id: 'complete_album',
    icon: '👑',
    target: 8,
    nameAr: 'ألبوم العمارة',
    nameEn: 'Full Album',
    descAr: 'اكتشف جميع الركاب الثمانية في الألبوم',
    descEn: 'Discover all 8 passengers in the Album',
  },
  {
    id: 'daily_player',
    icon: '📅',
    target: 1,
    nameAr: 'تحدّي اليوم',
    nameEn: 'Daily Challenger',
    descAr: 'العب جولة في التحدي اليومي',
    descEn: 'Complete a Daily Challenge run',
  },
];

export type PowerUpId = 'turbo_motor' | 'calm_music' | 'bigger_cabin' | 'remove_strike';

export interface PowerUpDef {
  id: PowerUpId;
  cost: number;
  durationSec: number;
  icon: string;
  nameAr: string;
  nameEn: string;
}

export const POWER_UPS: Record<PowerUpId, PowerUpDef> = {
  turbo_motor: {
    id: 'turbo_motor',
    cost: 30,
    durationSec: 12,
    icon: '⚡',
    nameAr: 'توربو',
    nameEn: 'Turbo',
  },
  calm_music: {
    id: 'calm_music',
    cost: 35,
    durationSec: 10,
    icon: '🎵',
    nameAr: 'موسيقى',
    nameEn: 'Calm',
  },
  bigger_cabin: {
    id: 'bigger_cabin',
    cost: 50,
    durationSec: 0,
    icon: '📦',
    nameAr: 'سعة +2',
    nameEn: 'Cab +2',
  },
  remove_strike: {
    id: 'remove_strike',
    cost: 60,
    durationSec: 0,
    icon: '💚',
    nameAr: 'إصلاح',
    nameEn: 'Heal',
  },
};

export type RunUpgradeId =
  | 'speed_boost'
  | 'patience_boost'
  | 'coin_magnet'
  | 'extra_space'
  | 'vip_charm'
  | 'soft_brakes';

export interface RunUpgradeDef {
  id: RunUpgradeId;
  icon: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
}

export const RUN_UPGRADES: RunUpgradeDef[] = [
  {
    id: 'speed_boost',
    icon: '🚀',
    nameAr: 'محرك صاروخي',
    nameEn: 'Rocket Motor',
    descAr: '+25% سرعة المصعد لبقية الجولة',
    descEn: '+25% elevator speed for this run',
  },
  {
    id: 'patience_boost',
    icon: '☕',
    nameAr: 'قهوة مجانية',
    nameEn: 'Free Coffee',
    descAr: 'صبر الركاب يدوم أطول بنسبة 30%',
    descEn: 'Passengers stay patient 30% longer',
  },
  {
    id: 'coin_magnet',
    icon: '🪙',
    nameAr: 'بقشيش سخي',
    nameEn: 'Generous Tips',
    descAr: '+5 عملات إضافية مع كل توصيلة',
    descEn: '+5 bonus coins on every delivery',
  },
  {
    id: 'extra_space',
    icon: '🛋️',
    nameAr: 'كابينة واسعة',
    nameEn: 'Spacious Cab',
    descAr: '+1 مساحة إضافية في المصعد',
    descEn: '+1 extra passenger space in cab',
  },
  {
    id: 'vip_charm',
    icon: '👑',
    nameAr: 'سجادة حمراء',
    nameEn: 'Red Carpet',
    descAr: 'فرصة أعلى لظهور الشخصيات المهمة VIP',
    descEn: 'Higher chance of VIP passengers',
  },
  {
    id: 'soft_brakes',
    icon: '🛡️',
    nameAr: 'فرامل ناعمة',
    nameEn: 'Soft Brakes',
    descAr: 'تحمي بيض سيدة الدجاج وتقلل سرقة اللص',
    descEn: 'Protects eggs & blocks half of thief steals',
  },
];

export const FUNNY_BUBBLES: Record<PassengerType, { ar: string[]; en: string[] }> = {
  resident: {
    ar: ['يلا يا كابتن!', 'نسيت المفاتيح!', 'أحلى أسانسير!', 'بسرعة لو سمحت!'],
    en: ["Let's go, cap!", 'Forgot my keys!', 'Best elevator!', 'Hurry please!'],
  },
  grandma: {
    ar: ['على مهلك يا ابني!', 'البقشيش جاهز!', 'الله يعطيك العافية!'],
    en: ['No rush, dear!', 'Nice tip for you!', 'Bless you!'],
  },
  shy_genie: {
    ar: ['لوحدي بس!', 'أمنية سريعة!', 'هدوء من فضلك!'],
    en: ['Private ride!', 'Quick wish!', 'Quiet ride please!'],
  },
  delivery_man: {
    ar: ['طرد مستعجل!', 'مكافأة دبل!', 'بسرعة البرق!'],
    en: ['Express parcel!', 'Double pay!', 'Lightning fast!'],
  },
  onion_man: {
    ar: ['بصل طازج!', 'ليش بتبكوا؟', 'ريحة طبخ!'],
    en: ['Fresh onions!', 'Why crying?', 'Tasty aroma!'],
  },
  chicken_lady: {
    ar: ['البيض هيقع!', 'فرامل بالراحة!', 'كوكو كوكو!'],
    en: ['Watch the eggs!', 'Easy on brakes!', 'Cluck cluck!'],
  },
  balloon_kid: {
    ar: ['ضغطت زر ثاني!', 'شوف البالونات!', 'هيييه!'],
    en: ['Pressed a button!', 'Look! Balloons!', 'Wheee!'],
  },
  giant: {
    ar: ['وسّعوا الطريق!', 'تمرين اليوم!', 'ثقيل شوي!'],
    en: ['Make way!', 'Gym day!', 'Coming through!'],
  },
  chef: {
    ar: ['انتبه للكعكة!', 'توقف بنعومة!', 'كعكة فاخرة!'],
    en: ['Watch the cake!', 'Smooth stop!', 'Masterpiece cake!'],
  },
  thief: {
    ar: ['لا تنظر لي!', 'عملات لامعة!', 'هأهأهأ!'],
    en: ["Don't mind me!", 'Shiny coins!', 'Hehehe!'],
  },
  policeman: {
    ar: ['الأمان أولاً!', 'عيني على اللص!', 'تحت السيطرة!'],
    en: ['Safety first!', 'Eyes on thief!', 'All clear!'],
  },
  diver: {
    ar: ['المصعد مبلل!', 'انتبه للانزلاق!', 'بلوب بلوب!'],
    en: ['Slippery floor!', 'Watch the slide!', 'Blub blub!'],
  },
  astronaut: {
    ar: ['إلى القمة!', 'أعلى طابق!', 'انطلاق!'],
    en: ['To the top!', 'High orbit!', 'Blast off!'],
  },
  vip: {
    ar: ['وقتي من ذهب!', 'بقشيش ملكي!', 'الطابق فوراً!'],
    en: ['Time is gold!', 'Royal tip!', 'Express please!'],
  },
};

export type BossType = 'wedding_party' | 'moving_day' | 'runaway_sheep';

export interface LevelDef {
  level: number;
  targetDeliveries: number;
  timeLimitSec: number;
  floorCount: number;
  spawnMult: number;
  patienceMult: number;
  boss?: BossType;
  nameAr: string;
  nameEn: string;
}

const BOSS_CYCLE: BossType[] = ['wedding_party', 'moving_day', 'runaway_sheep'];

export const LEVELS: LevelDef[] = Array.from({ length: 60 }, (_, idx) => {
  const level = idx + 1;
  const isBoss = level % 10 === 0;
  const boss: BossType | undefined = isBoss
    ? BOSS_CYCLE[(level / 10 - 1) % BOSS_CYCLE.length]
    : undefined;
  const floorCount = Math.min(12, 5 + Math.floor(idx / 8));
  const targetDeliveries = Math.min(38, 5 + Math.floor(idx * 0.52) + (isBoss ? 3 : 0));
  const timeLimitSec = Math.round(targetDeliveries * Math.max(3.6, 6.8 - idx * 0.05) + (isBoss ? 12 : 8));
  const spawnMult = Math.max(0.48, 1.05 - idx * 0.0095);
  const patienceMult = Math.max(0.66, 1.08 - idx * 0.007);

  let nameAr = `المرحلة ${level}`;
  let nameEn = `Level ${level}`;
  if (boss === 'wedding_party') {
    nameAr = `زعيم ${level}: حفلة الزفاف!`;
    nameEn = `Boss ${level}: Wedding Party!`;
  } else if (boss === 'moving_day') {
    nameAr = `زعيم ${level}: يوم العزال!`;
    nameEn = `Boss ${level}: Moving Day!`;
  } else if (boss === 'runaway_sheep') {
    nameAr = `زعيم ${level}: الخروف الهارب!`;
    nameEn = `Boss ${level}: Runaway Sheep!`;
  }

  return { level, targetDeliveries, timeLimitSec, floorCount, spawnMult, patienceMult, boss, nameAr, nameEn };
});

export type DailyMissionMetric = 'deliveries' | 'score' | 'combo' | 'powerups' | 'runs';

export interface DailyMissionDef {
  id: string;
  metric: DailyMissionMetric;
  target: number;
  reward: number;
  icon: string;
  titleAr: string;
  titleEn: string;
}

const DAILY_MISSION_POOL: DailyMissionDef[] = [
  {
    id: 'dm_deliv_10',
    metric: 'deliveries',
    target: 10,
    reward: 45,
    icon: '🛎️',
    titleAr: 'أوصل 10 ركاب اليوم',
    titleEn: 'Deliver 10 passengers today',
  },
  {
    id: 'dm_deliv_25',
    metric: 'deliveries',
    target: 25,
    reward: 80,
    icon: '🚀',
    titleAr: 'أوصل 25 راكباً اليوم',
    titleEn: 'Deliver 25 passengers today',
  },
  {
    id: 'dm_score_150',
    metric: 'score',
    target: 150,
    reward: 60,
    icon: '🪙',
    titleAr: 'اجمع 150 عملة في جولة',
    titleEn: 'Score 150 coins in one run',
  },
  {
    id: 'dm_combo_3',
    metric: 'combo',
    target: 3,
    reward: 55,
    icon: '🔥',
    titleAr: 'حقق كومبو x3',
    titleEn: 'Reach a x3 combo',
  },
  {
    id: 'dm_powerup_1',
    metric: 'powerups',
    target: 1,
    reward: 50,
    icon: '⚡',
    titleAr: 'استخدم قوة مساعدة واحدة',
    titleEn: 'Use 1 in-run power-up',
  },
  {
    id: 'dm_runs_2',
    metric: 'runs',
    target: 2,
    reward: 40,
    icon: '🎮',
    titleAr: 'العب جولتين اليوم',
    titleEn: 'Play 2 runs today',
  },
];

export function getTodayDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDailyMissionsForDate(dateKey: string): DailyMissionDef[] {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const pool = [...DAILY_MISSION_POOL];
  const chosen: DailyMissionDef[] = [];
  let seed = h >>> 0;
  while (chosen.length < 3 && pool.length > 0) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const idx = seed % pool.length;
    chosen.push(pool.splice(idx, 1)[0]);
  }
  return chosen;
}

export function getElevatorSkin(skinId: string): ElevatorSkinDef {
  return ELEVATOR_SKINS.find((s) => s.id === skinId) ?? ELEVATOR_SKINS[0];
}

export function floorIndexToY(floorIndex: number, floorCount: number = LAYOUT.floorCountStart): number {
  const clamped = Math.max(0, Math.min(floorCount - 1, floorIndex));
  return LAYOUT.groundY - clamped * LAYOUT.floorHeight;
}

export function yToNearestFloorIndex(y: number, floorCount: number = LAYOUT.floorCountStart): number {
  const raw = Math.round((LAYOUT.groundY - y) / LAYOUT.floorHeight);
  return Math.max(0, Math.min(floorCount - 1, raw));
}
