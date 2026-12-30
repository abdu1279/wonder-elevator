import Phaser from 'phaser';
import type { CharacterSpriteId } from '../config/gameConfig';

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
  ];

  for (const item of svgAssets) {
    scene.load.svg(item.key, item.path, { width: item.width, height: item.height });
  }
}

export function registerCharacterAnimations(scene: Phaser.Scene): void {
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
