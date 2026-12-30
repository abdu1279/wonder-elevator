import Phaser from 'phaser';
import type { CharacterSpriteId, PassengerType } from '../config/gameConfig';

const PASSENGER_V2_TYPES: PassengerType[] = [
  'resident',
  'shy_genie',
  'onion_man',
  'giant',
  'chicken_lady',
  'thief',
  'policeman',
  'vip',
];

export type PassengerMood = 'idle' | 'happy' | 'angry';

export function passengerV2TextureKey(type: PassengerType, mood: PassengerMood = 'idle'): string {
  return `char_v2_${type}_${mood}`;
}

const CHARACTER_FOLDERS: Record<CharacterSpriteId, { folder: string; prefix: string }> = {
  malePerson: { folder: 'Male person', prefix: 'character_malePerson' },
  femalePerson: { folder: 'Female person', prefix: 'character_femalePerson' },
  maleAdventurer: { folder: 'Male adventurer', prefix: 'character_maleAdventurer' },
  femaleAdventurer: { folder: 'Female adventurer', prefix: 'character_femaleAdventurer' },
  robot: { folder: 'Robot', prefix: 'character_robot' },
  zombie: { folder: 'Zombie', prefix: 'character_zombie' },
};

const POSES = [
  'idle',
  'walk0',
  'walk1',
  'walk2',
  'walk3',
  'walk4',
  'walk5',
  'walk6',
  'walk7',
  'cheer0',
  'cheer1',
  'hurt',
  'talk',
  'think',
  'show',
] as const;

export function charTextureKey(id: CharacterSpriteId, pose: (typeof POSES)[number]): string {
  return `char_${id}_${pose}`;
}

export function preloadGameAssets(scene: Phaser.Scene): void {
  // Load Kenney Toon Characters
  for (const [id, info] of Object.entries(CHARACTER_FOLDERS) as [
    CharacterSpriteId,
    { folder: string; prefix: string },
  ][]) {
    for (const pose of POSES) {
      const url = `assets/characters/${encodeURIComponent(info.folder)}/${info.prefix}_${pose}.png`;
      scene.load.image(charTextureKey(id, pose), url);
    }
  }

  // Load Kenney UI Pack 2.0 assets
  const uiAssets: Record<string, string> = {
    ui_btn_grey_rect_gloss: 'assets/ui/PNG/Grey/button_rectangle_depth_gloss.png',
    ui_btn_grey_round_gloss: 'assets/ui/PNG/Grey/button_round_depth_gloss.png',
    ui_btn_yellow_rect: 'assets/ui/PNG/Yellow/button_rectangle_depth_gloss.png',
    ui_btn_yellow_rect_flat: 'assets/ui/PNG/Yellow/button_rectangle_depth_flat.png',
    ui_btn_blue_rect: 'assets/ui/PNG/Blue/button_rectangle_depth_gloss.png',
    ui_btn_blue_rect_flat: 'assets/ui/PNG/Blue/button_rectangle_depth_flat.png',
    ui_btn_grey_rect: 'assets/ui/PNG/Grey/button_rectangle_depth_flat.png',
    ui_btn_yellow_round: 'assets/ui/PNG/Yellow/button_round_depth_gloss.png',
    ui_btn_blue_round: 'assets/ui/PNG/Blue/button_round_depth_gloss.png',
    ui_btn_grey_round: 'assets/ui/PNG/Grey/button_round_depth_flat.png',
    ui_btn_blue_square: 'assets/ui/PNG/Blue/button_square_depth_gloss.png',
    ui_btn_yellow_square: 'assets/ui/PNG/Yellow/button_square_depth_gloss.png',
    ui_btn_grey_square: 'assets/ui/PNG/Grey/button_square_depth_flat.png',
    ui_star_yellow: 'assets/ui/PNG/Yellow/star.png',
    ui_star_grey: 'assets/ui/PNG/Grey/star_outline_depth.png',
    ui_icon_play: 'assets/ui/PNG/Extra/icon_play_light.png',
    ui_icon_play_dark: 'assets/ui/PNG/Extra/icon_play_dark.png',
    ui_icon_repeat: 'assets/ui/PNG/Extra/icon_repeat_light.png',
    ui_icon_up: 'assets/ui/PNG/Extra/icon_arrow_up_light.png',
    ui_icon_down: 'assets/ui/PNG/Extra/icon_arrow_down_light.png',
    ui_check_on: 'assets/ui/PNG/Blue/check_square_color_checkmark.png',
    ui_check_off: 'assets/ui/PNG/Grey/check_square_grey.png',
    ui_icon_cross: 'assets/ui/PNG/Yellow/icon_cross.png',
    ui_icon_check: 'assets/ui/PNG/Blue/icon_checkmark.png',
    ui_panel_rect: 'assets/ui/PNG/Grey/button_rectangle_border.png',
    ui_arrow_n: 'assets/ui/PNG/Yellow/arrow_decorative_n.png',
    ui_arrow_s: 'assets/ui/PNG/Yellow/arrow_decorative_s.png',
  };

  for (const [key, path] of Object.entries(uiAssets)) {
    scene.load.image(key, path);
  }

  // Load illustrated SVG room art, animated props, elevator logo, and unified UI icons
  const svgAssets: { key: string; path: string; width: number; height: number }[] = [
    { key: 'art_cafe_back', path: 'assets/art/cafe_back.svg', width: 800, height: 640 },
    { key: 'art_cafe_fg', path: 'assets/art/cafe_fg.svg', width: 800, height: 640 },
    { key: 'art_prop_plant', path: 'assets/art/prop_plant.svg', width: 240, height: 280 },
    { key: 'art_prop_cat', path: 'assets/art/prop_cat.svg', width: 220, height: 160 },
    { key: 'art_prop_lamp', path: 'assets/art/prop_lamp.svg', width: 160, height: 192 },
    { key: 'art_prop_curtain', path: 'assets/art/prop_curtain.svg', width: 88, height: 272 },
    { key: 'art_prop_clock', path: 'assets/art/prop_clock.svg', width: 128, height: 128 },
    { key: 'art_logo_elevator', path: 'assets/art/logo_elevator.svg', width: 880, height: 390 },
    { key: 'art_icon_play', path: 'assets/art/icon_play.svg', width: 128, height: 128 },
    { key: 'art_icon_daily', path: 'assets/art/icon_daily.svg', width: 128, height: 128 },
    { key: 'art_icon_album', path: 'assets/art/icon_album.svg', width: 128, height: 128 },
    { key: 'art_icon_shop', path: 'assets/art/icon_shop.svg', width: 128, height: 128 },
    { key: 'art_icon_achievements', path: 'assets/art/icon_achievements.svg', width: 128, height: 128 },
    { key: 'art_icon_settings', path: 'assets/art/icon_settings.svg', width: 128, height: 128 },
    { key: 'art_btn_brass_play', path: 'assets/art/btn_brass_play.svg', width: 920, height: 352 },
    { key: 'art_btn_chunky_daily', path: 'assets/art/btn_chunky_daily.svg', width: 760, height: 224 },
    { key: 'art_btn_chunky_icon', path: 'assets/art/btn_chunky_icon.svg', width: 264, height: 264 },
    { key: 'art_coin_gold', path: 'assets/art/coin_gold.svg', width: 128, height: 128 },
    { key: 'art_icon_color_daily', path: 'assets/art/icon_color_daily.svg', width: 144, height: 144 },
    { key: 'art_icon_color_album', path: 'assets/art/icon_color_album.svg', width: 144, height: 144 },
    { key: 'art_icon_color_shop', path: 'assets/art/icon_color_shop.svg', width: 144, height: 144 },
    { key: 'art_icon_color_achievements', path: 'assets/art/icon_color_achievements.svg', width: 144, height: 144 },
    { key: 'art_icon_color_settings', path: 'assets/art/icon_color_settings.svg', width: 144, height: 144 },
    { key: 'art_jungle_back', path: 'assets/art/jungle_back.svg', width: 800, height: 640 },
    { key: 'art_room_pet_shop', path: 'assets/art/room_pet_shop.svg', width: 800, height: 640 },
    { key: 'art_room_kitchen', path: 'assets/art/room_kitchen.svg', width: 800, height: 640 },
    { key: 'art_room_library', path: 'assets/art/room_library.svg', width: 800, height: 640 },
    { key: 'art_room_bedroom', path: 'assets/art/room_bedroom.svg', width: 800, height: 640 },
    { key: 'art_room_music_studio', path: 'assets/art/room_music_studio.svg', width: 800, height: 640 },
    { key: 'art_room_art_studio', path: 'assets/art/room_art_studio.svg', width: 800, height: 640 },
    { key: 'art_room_game_room', path: 'assets/art/room_game_room.svg', width: 800, height: 640 },
    { key: 'art_room_laundry', path: 'assets/art/room_laundry.svg', width: 800, height: 640 },
    { key: 'art_room_farm_left', path: 'assets/art/room_farm_left.svg', width: 800, height: 640 },
    { key: 'art_room_farm_right', path: 'assets/art/room_farm_right.svg', width: 800, height: 640 },
    { key: 'art_room_underwater_left', path: 'assets/art/room_underwater_left.svg', width: 800, height: 640 },
    { key: 'art_room_underwater_right', path: 'assets/art/room_underwater_right.svg', width: 800, height: 640 },
    { key: 'art_room_space_left', path: 'assets/art/room_space_left.svg', width: 800, height: 640 },
    { key: 'art_room_space_right', path: 'assets/art/room_space_right.svg', width: 800, height: 640 },
    { key: 'art_room_ghost_left', path: 'assets/art/room_ghost_left.svg', width: 800, height: 640 },
    { key: 'art_room_ghost_right', path: 'assets/art/room_ghost_right.svg', width: 800, height: 640 },
  ];

  for (const item of svgAssets) {
    scene.load.svg(item.key, item.path, { width: item.width, height: item.height });
  }

  // Game Icons FREE (Karja Studio, commercial license) — selected 128px PNGs
  const gameIcons = [
    'coin',
    'money_bag',
    'shopping_cart',
    'chest',
    'gift',
    'lock',
    'check',
    'bell',
    'music',
    'trophy',
    'medal',
    'crown',
    'star',
    'sparkle',
    'vip_badge',
    'flame',
    'bolt',
    'shield',
    'level_up',
    'heart',
    'clock',
    'backpack',
    'gem',
    'users',
    'verified',
    'key',
  ];
  for (const name of gameIcons) {
    scene.load.image(`icon_${name}`, `assets/icons/${name}.png`);
  }

  // Cozy Room Pack FREE v1.0 (Goba Games, commercial license) — cartoon cel-shaded 2D sprites
  const cozyProps = [
    'bed_double',
    'nightstand',
    'lamp_table',
    'plant_rubber',
    'wardrobe',
    'teddy_bear',
    'clock_alarm',
    'frame_picture',
    'shelf_wall',
    'rug_round',
  ];
  for (const name of cozyProps) {
    scene.load.image(`cozy_${name}`, `assets/cozy_room/${name}.png`);
  }

  // Custom Wonder Elevator v2 cartoon SVG passengers (8 types x 3 moods: idle, happy, angry)
  const moods: PassengerMood[] = ['idle', 'happy', 'angry'];
  for (const pType of PASSENGER_V2_TYPES) {
    const w = pType === 'giant' ? 340 : 240;
    const h = pType === 'giant' ? 340 : 300;
    for (const mood of moods) {
      scene.load.svg(
        passengerV2TextureKey(pType, mood),
        `assets/characters_v2/${pType}_${mood}.svg`,
        { width: w, height: h },
      );
    }
  }
}

let outlinesBaked = false;

function bakeCharacterOutlines(scene: Phaser.Scene): void {
  if (outlinesBaked || typeof document === 'undefined') return;
  outlinesBaked = true;

  const outlineColor = '#182338';
  const r = 4;
  const offsets: [number, number][] = [
    [-r, 0], [r, 0], [0, -r], [0, r],
    [-r * 0.72, -r * 0.72], [r * 0.72, -r * 0.72],
    [-r * 0.72, r * 0.72], [r * 0.72, r * 0.72],
  ];

  for (const id of Object.keys(CHARACTER_FOLDERS) as CharacterSpriteId[]) {
    for (const pose of POSES) {
      const key = charTextureKey(id, pose);
      if (!scene.textures.exists(key)) continue;
      const tex = scene.textures.get(key);
      const src = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      if (!src || !src.width || !src.height) continue;

      const w = src.width;
      const h = src.height;

      // Create dark silhouette mask once
      const sil = document.createElement('canvas');
      sil.width = w;
      sil.height = h;
      const sctx = sil.getContext('2d');
      if (!sctx) continue;
      sctx.drawImage(src, 0, 0);
      sctx.globalCompositeOperation = 'source-in';
      sctx.fillStyle = outlineColor;
      sctx.fillRect(0, 0, w, h);

      // Compose outlined sprite onto new canvas
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const octx = out.getContext('2d');
      if (!octx) continue;
      for (const [dx, dy] of offsets) {
        octx.drawImage(sil, dx, dy);
      }
      octx.drawImage(src, 0, 0);

      scene.textures.remove(key);
      scene.textures.addCanvas(key, out);
    }
  }
}

export function registerCharacterAnimations(scene: Phaser.Scene): void {
  bakeCharacterOutlines(scene);

  for (const id of Object.keys(CHARACTER_FOLDERS) as CharacterSpriteId[]) {
    const walkKey = `anim_${id}_walk`;
    if (!scene.anims.exists(walkKey)) {
      scene.anims.create({
        key: walkKey,
        frames: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
          key: charTextureKey(id, `walk${i}` as (typeof POSES)[number]),
        })),
        frameRate: 12,
        repeat: -1,
      });
    }

    const cheerKey = `anim_${id}_cheer`;
    if (!scene.anims.exists(cheerKey)) {
      scene.anims.create({
        key: cheerKey,
        frames: [
          { key: charTextureKey(id, 'cheer0') },
          { key: charTextureKey(id, 'cheer1') },
        ],
        frameRate: 6,
        repeat: -1,
      });
    }
  }
}
