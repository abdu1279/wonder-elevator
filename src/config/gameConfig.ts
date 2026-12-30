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
  bioAr: string;
  bioEn: string;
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
    bioAr: 'دائماً ينسى مفاتيحه في الشقة ويبتسم رغم ذلك!',
    bioEn: 'Always forgets their keys upstairs and still smiles about it!',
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
    bioAr: 'يحقق ثلاث أمنيات... لكنه يخجل من ركوب المصعد مع الغرباء!',
    bioEn: 'Grants three wishes... but gets stage fright sharing an elevator!',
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
    ruleAr: 'الركاب الآخرون معه يفقدون صبرهم أسرع بنسبة 50٪!',
    ruleEn: 'Other passengers aboard lose patience 50% faster!',
    bioAr: 'يحب طبخ البصل المشوي ويستغرب لماذا يبكي الجميع حوله!',
    bioEn: 'Loves grilled onions and wonders why everyone around him cries!',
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
    ruleAr: 'يشغل مكانين ويبطّئ المصعد بنسبة 30٪!',
    ruleEn: 'Takes 2 spaces and slows the elevator by 30%!',
    bioAr: 'يرفع الأثقال يومياً ويجعل كابل المصعد يتصبب عرقاً!',
    bioEn: 'Lifts weights daily and makes the elevator cable sweat!',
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
    ruleAr: 'التوقف من سرعة عالية يكسر بيضة: -5 عملات!',
    ruleEn: 'Stopping from high speed breaks an egg: -5 coins!',
    bioAr: 'تحمل سلة بيض طازج ولا تحب الفرامل المفاجئة أبداً!',
    bioEn: 'Carries fresh eggs everywhere and hates sudden brakes!',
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
    ruleAr: 'يسرق 3 عملات عند كل طابق يمر به ما لم يكن الشرطي موجوداً!',
    ruleEn: 'Steals 3 coins per floor passed unless the Policeman is aboard!',
    bioAr: 'يتظاهر بأنه يربط حذاءه بينما يختلس العملات في الطريق!',
    bioEn: 'Pretends to tie his shoelaces while pocketing coins on the way!',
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
    bioAr: 'يعرف كل طوابق العمارة عن ظهر قلب ولا يفوته أي لص!',
    bioEn: 'Knows every floor by heart and never lets a thief slip by!',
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
    ruleAr: 'مكافأة 3 أضعاف، لكن صبره قصير جداً!',
    ruleEn: 'Triple reward, but very short patience!',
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
  shy_genie: {
    ar: ['لوحدي بس!', 'لا أحد يصعد!', 'أمنية سريعة!'],
    en: ['Just me please!', 'No crowds!', 'Quick wish!'],
  },
  onion_man: {
    ar: ['بصل طازج!', 'ليش بتبكوا؟', 'ريحة طبخ!'],
    en: ['Fresh onions!', 'Why crying?', 'Tasty aroma!'],
  },
  giant: {
    ar: ['وسّعوا الطريق!', 'تمرين اليوم!', 'ثقيل شوي!'],
    en: ['Make way!', 'Gym day!', 'Coming through!'],
  },
  chicken_lady: {
    ar: ['البيض هيقع!', 'فرامل بالراحة!', 'كوكو كوكو!'],
    en: ['Watch the eggs!', 'Easy on brakes!', 'Cluck cluck!'],
  },
  thief: {
    ar: ['لا تنظر لي!', 'بربط حذائي...', 'عملات لامعة!'],
    en: ["Don't mind me!", 'Tying my shoe...', 'Shiny coins!'],
  },
  policeman: {
    ar: ['الأمان أولاً!', 'عيني على اللص!', 'تحت السيطرة!'],
    en: ['Safety first!', 'Eyes on thief!', 'All clear!'],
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
  spawnMult: number;
  patienceMult: number;
  boss?: BossType;
  nameAr: string;
  nameEn: string;
}

const BOSS_CYCLE: BossType[] = ['wedding_party', 'moving_day', 'runaway_sheep'];

export const LEVELS: LevelDef[] = Array.from({ length: 30 }, (_, idx) => {
  const level = idx + 1;
  const isBoss = level % 5 === 0;
  const boss: BossType | undefined = isBoss
    ? BOSS_CYCLE[((level / 5) - 1) % BOSS_CYCLE.length]
    : undefined;
  const targetDeliveries = Math.min(28, 5 + Math.floor(idx * 0.8) + (isBoss ? 2 : 0));
  const spawnMult = Math.max(0.55, 1.05 - idx * 0.016);
  const patienceMult = Math.max(0.72, 1.1 - idx * 0.012);

  let nameAr = `المرحلة ${level}`;
  let nameEn = `Level ${level}`;
  if (boss === 'wedding_party') {
    nameAr = 'حفلة الزفاف!';
    nameEn = 'Wedding Party!';
  } else if (boss === 'moving_day') {
    nameAr = 'يوم العزال!';
    nameEn = 'Moving Day!';
  } else if (boss === 'runaway_sheep') {
    nameAr = 'الخروف الهارب!';
    nameEn = 'Runaway Sheep!';
  }

  return { level, targetDeliveries, spawnMult, patienceMult, boss, nameAr, nameEn };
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
