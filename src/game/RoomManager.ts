import Phaser from 'phaser';
import {
  LAYOUT,
  PALETTE,
  UNLOCKABLE_FLOORS,
  floorIndexToY,
  type UnlockableFloorDef,
  type UnlockableFloorId,
} from '../config/gameConfig';
import { mountIllustratedCafeRoom, type AnimatedCafeRoom } from './CafeRoomShowcase';

export type RoomId =
  | 'cafe'
  | 'pet_shop'
  | 'plant_room'
  | 'kitchen'
  | 'library'
  | 'bedroom'
  | 'music_studio'
  | 'art_studio'
  | 'game_room'
  | 'laundry';

interface FloorRoomPair {
  floor: number;
  left: RoomId;
  right: RoomId;
}

const BUILDING_LAYOUT: FloorRoomPair[] = [
  { floor: 0, left: 'cafe', right: 'pet_shop' },
  { floor: 1, left: 'plant_room', right: 'kitchen' },
  { floor: 2, left: 'library', right: 'bedroom' },
  { floor: 3, left: 'music_studio', right: 'art_studio' },
  { floor: 4, left: 'game_room', right: 'laundry' },
];

const ROOM_TEXTURES: Record<RoomId, string> = {
  cafe: 'art_cafe_back',
  pet_shop: 'art_room_pet_shop',
  plant_room: 'art_jungle_back',
  kitchen: 'art_room_kitchen',
  library: 'art_room_library',
  bedroom: 'art_room_bedroom',
  music_studio: 'art_room_music_studio',
  art_studio: 'art_room_art_studio',
  game_room: 'art_room_game_room',
  laundry: 'art_room_laundry',
};

export class RoomManager {
  private cafeRoom: AnimatedCafeRoom | null = null;
  private updaters: ((dt: number, elapsed: number) => void)[] = [];
  private activeSpecialFloors = new Map<number, UnlockableFloorDef>();
  private elapsed = 0;

  constructor(
    scene: Phaser.Scene,
    floorCount: number = LAYOUT.floorCountStart,
    unlockedFloors: UnlockableFloorId[] = [],
  ) {
    const leftRoomX = LAYOUT.buildingLeft + 12;
    const shaftLeft = LAYOUT.shaftCenterX - LAYOUT.shaftWidth / 2;
    const shaftRight = LAYOUT.shaftCenterX + LAYOUT.shaftWidth / 2;
    const leftRoomW = shaftLeft - leftRoomX - 10;
    const rightRoomX = shaftRight + 10;
    const rightRoomW = LAYOUT.buildingRight - 12 - rightRoomX;
    const roomH = LAYOUT.floorHeight - 20;

    // Map unlocked special floors to their designated floor index
    for (const def of UNLOCKABLE_FLOORS) {
      if (unlockedFloors.includes(def.id)) {
        this.activeSpecialFloors.set(def.floorIndex, def);
      }
    }

    for (let f = 0; f < floorCount; f++) {
      const floorBottom = floorIndexToY(f, floorCount);
      const floorTop = floorBottom - LAYOUT.floorHeight + 8;

      const special = this.activeSpecialFloors.get(f);
      if (special) {
        this.mountSpecialFloor(scene, special, leftRoomX, rightRoomX, floorTop, leftRoomW, rightRoomW, roomH);
      } else {
        const pair = BUILDING_LAYOUT[f % BUILDING_LAYOUT.length];
        this.mountRoom(scene, pair.left, leftRoomX, floorTop, leftRoomW, roomH);
        this.mountRoom(scene, pair.right, rightRoomX, floorTop, rightRoomW, roomH);
      }
    }
  }

  public getFloorReaction(floorIndex: number): string | null {
    return this.activeSpecialFloors.get(floorIndex)?.reactionEmoji ?? null;
  }

  private mountSpecialFloor(
    scene: Phaser.Scene,
    def: UnlockableFloorDef,
    leftX: number,
    rightX: number,
    y: number,
    leftW: number,
    rightW: number,
    h: number,
  ): void {
    scene.add.image(leftX, y, def.leftTex).setOrigin(0, 0).setDisplaySize(leftW, h).setDepth(12);
    scene.add.image(rightX, y, def.rightTex).setOrigin(0, 0).setDisplaySize(rightW, h).setDepth(12);

    const lsx = leftW / 400;
    const rsx = rightW / 400;
    const sy = h / 320;
    const fx = scene.add.graphics().setDepth(15);

    if (def.id === 'rooftop_farm') {
      // Animated spinning windmill blades on Right + drifting hay sparkle & gentle baa cloud on Left!
      const hubX = rightX + 317 * rsx;
      const hubY = y + 124 * sy;
      const blades = scene.add.container(hubX, hubY).setDepth(15);
      const bg = scene.add.graphics();
      bg.fillStyle(PALETTE.cream, 0.95);
      bg.lineStyle(3, PALETTE.navyDeep, 1);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        bg.save();
        const bx = Math.cos(ang) * 46 * rsx;
        const by = Math.sin(ang) * 46 * sy;
        bg.lineStyle(5, PALETTE.navyDeep, 1);
        bg.lineBetween(0, 0, bx, by);
        bg.fillStyle(PALETTE.gold, 0.92);
        bg.fillCircle(bx * 0.72, by * 0.72, 9 * rsx);
        bg.restore();
      }
      bg.fillStyle(PALETTE.coral, 1);
      bg.fillCircle(0, 0, 9 * rsx);
      bg.lineStyle(2.5, PALETTE.navyDeep, 1);
      bg.strokeCircle(0, 0, 9 * rsx);
      blades.add(bg);

      this.updaters.push((dt, t) => {
        blades.rotation += dt * 1.1;
        fx.clear();
        // Gentle floating pollen/sun sparkles over the sheep pasture
        for (let i = 0; i < 3; i++) {
          const px = leftX + ((120 + i * 90 + t * 18) % 360) * lsx;
          const py = y + (150 + Math.sin(t * 2.2 + i * 2) * 18) * sy;
          fx.fillStyle(0xfff5b8, 0.7);
          fx.fillCircle(px, py, 3.5 * lsx);
        }
      });
    } else if (def.id === 'underwater') {
      this.updaters.push((_dt, t) => {
        fx.clear();
        // Shimmering bubbles rising across both ocean halves + pulsing jellyfish aura
        for (let i = 0; i < 5; i++) {
          const p = (t * 0.45 + i * 0.2) % 1;
          fx.fillStyle(0xffffff, (1 - p) * 0.75);
          fx.fillCircle(leftX + (60 + i * 70 + Math.sin(t * 3 + i) * 6) * lsx, y + (270 - p * 230) * sy, (3 + (i % 3)) * lsx);
          fx.fillCircle(rightX + (50 + i * 72 + Math.cos(t * 2.7 + i) * 6) * rsx, y + (270 - ((p + 0.5) % 1) * 230) * sy, (3 + ((i + 1) % 3)) * rsx);
        }
        fx.fillStyle(0xff9ebb, 0.14 + Math.sin(t * 2.5) * 0.06);
        fx.fillCircle(leftX + 252 * lsx, y + 114 * sy, 48 * lsx);
      });
    } else if (def.id === 'space') {
      this.updaters.push((_dt, t) => {
        fx.clear();
        // Twinkling stars & blinking starship console LEDs
        const blink = Math.sin(t * 5) > 0 ? 0.95 : 0.3;
        fx.fillStyle(PALETTE.coral, blink);
        fx.fillCircle(leftX + 136 * lsx, y + 248 * sy, 8 * lsx);
        fx.fillStyle(0x4cc9b8, 1 - blink * 0.5);
        fx.fillCircle(leftX + 192 * lsx, y + 248 * sy, 6 * lsx);
        // Drifting star glint in observatory dome
        const sx2 = rightX + (170 + ((t * 28) % 180)) * rsx;
        fx.fillStyle(0xfff8dc, 0.85);
        fx.fillCircle(sx2, y + (76 + Math.sin(t * 2) * 10) * sy, 3.5 * rsx);
      });
    } else if (def.id === 'ghost_attic') {
      // Friendly floating cartoon bedsheet ghost bobbing across the moonlit window!
      const ghost = scene.add.graphics().setDepth(15);
      ghost.fillStyle(0xfff8f0, 0.88);
      ghost.fillCircle(0, -10, 18);
      ghost.fillRect(-18, -10, 36, 22);
      ghost.fillCircle(-12, 12, 6);
      ghost.fillCircle(0, 12, 6);
      ghost.fillCircle(12, 12, 6);
      ghost.fillStyle(0x182338, 1);
      ghost.fillCircle(-6, -12, 3);
      ghost.fillCircle(6, -12, 3);
      ghost.fillCircle(0, -4, 3.5);

      this.updaters.push((_dt, t) => {
        ghost.setPosition(
          rightX + (265 + Math.sin(t * 1.4) * 38) * rsx,
          y + (116 + Math.cos(t * 2.1) * 14) * sy,
        );
        fx.clear();
        // Flickering candelabra glow on Left
        const flicker = 0.16 + Math.sin(t * 9) * 0.05;
        fx.fillStyle(PALETTE.gold, flicker);
        fx.fillCircle(leftX + 210 * lsx, y + 186 * sy, 62 * lsx);
      });
    }
  }

  private mountRoom(
    scene: Phaser.Scene,
    id: RoomId,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const sx = w / 400;
    const sy = h / 320;

    if (id === 'cafe') {
      this.cafeRoom = mountIllustratedCafeRoom(scene, x, y, w, h, 12, 24);
      return;
    }

    if (id === 'bedroom') {
      this.mountCozyBedroomRoom(scene, x, y, w, h);
      return;
    }

    scene.add
      .image(x, y, ROOM_TEXTURES[id])
      .setOrigin(0, 0)
      .setDisplaySize(w, h)
      .setDepth(12);

    const fx = scene.add.graphics().setDepth(14);

    if (id === 'plant_room') {
      const lamp = scene.add
        .image(x + 190 * sx, y, 'art_prop_lamp')
        .setOrigin(0.5, 0)
        .setDisplaySize(60 * sx, 74 * sy)
        .setDepth(14);
      const plant = scene.add
        .image(x + 345 * sx, y + 292 * sy, 'art_prop_plant')
        .setOrigin(0.5, 1)
        .setDisplaySize(86 * sx, 102 * sy)
        .setDepth(15);
      this.updaters.push((_dt, t) => {
        lamp.setRotation(Math.sin(t * 1.2) * 0.045);
        plant.setRotation(Math.sin(t * 1.65) * 0.036);
      });
    } else if (id === 'pet_shop') {
      this.updaters.push((_dt, t) => {
        fx.clear();
        for (let i = 0; i < 4; i++) {
          const p = (t * 0.55 + i * 0.25) % 1;
          fx.fillStyle(0xffffff, (1 - p) * 0.8);
          fx.fillCircle(
            x + (162 + i * 26 + Math.sin(t * 3 + i) * 3) * sx,
            y + (202 - p * 54) * sy,
            (2.5 + (i % 2)) * sx,
          );
        }
      });
    } else if (id === 'kitchen') {
      const lamp = scene.add
        .image(x + 202 * sx, y, 'art_prop_lamp')
        .setOrigin(0.5, 0)
        .setDisplaySize(54 * sx, 64 * sy)
        .setDepth(14);
      this.updaters.push((_dt, t) => {
        lamp.setRotation(Math.sin(t * 1.1 + 1.2) * 0.04);
        fx.clear();
        for (let i = 0; i < 3; i++) {
          const p = (t * 0.6 + i * 0.33) % 1;
          fx.fillStyle(0xffffff, Math.sin(p * Math.PI) * 0.65);
          fx.fillCircle(
            x + (202 + Math.sin(t * 3 + i * 2) * 6) * sx,
            y + (160 - p * 36) * sy,
            (4 + p * 5) * sx,
          );
        }
      });
    } else if (id === 'library') {
      this.updaters.push((_dt, t) => {
        fx.clear();
        const a = 0.16 + Math.sin(t * 2.1) * 0.05;
        fx.fillStyle(PALETTE.gold, a);
        fx.fillCircle(x + 348 * sx, y + 186 * sy, 52 * sx);
      });
    } else if (id === 'music_studio') {
      const note = scene.add
        .text(x + 210 * sx, y + 120 * sy, '♪', {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '34px',
          fontStyle: '800',
          color: PALETTE.goldHex,
          stroke: '#182338',
          strokeThickness: 5,
        })
        .setOrigin(0.5)
        .setDepth(15);
      this.updaters.push((_dt, t) => {
        fx.clear();
        const pulse = 0.2 + Math.sin(t * 3.5) * 0.12;
        fx.fillStyle(PALETTE.coral, pulse);
        fx.fillRoundedRect(x + 142 * sx, y + 20 * sy, 130 * sx, 52 * sy, 14);
        const p = (t * 0.45) % 1;
        note.setPosition(
          x + (210 + Math.sin(t * 3) * 14) * sx,
          y + (165 - p * 65) * sy,
        );
        note.setAlpha(Math.sin(p * Math.PI));
      });
    } else if (id === 'art_studio') {
      const lamp = scene.add
        .image(x + 140 * sx, y, 'art_prop_lamp')
        .setOrigin(0.5, 0)
        .setDisplaySize(54 * sx, 64 * sy)
        .setDepth(14);
      this.updaters.push((_dt, t) => {
        lamp.setRotation(Math.sin(t * 1.15 + 2.0) * 0.04);
      });
    } else if (id === 'game_room') {
      this.updaters.push((_dt, t) => {
        fx.clear();
        const glow = 0.14 + Math.sin(t * 5) * 0.06;
        fx.fillStyle(0x48e5d0, glow);
        fx.fillCircle(x + 80 * sx, y + 148 * sy, 48 * sx);
        const lavaY = y + (218 - ((Math.sin(t * 1.5) + 1) * 0.5) * 20) * sy;
        fx.fillStyle(PALETTE.gold, 0.9);
        fx.fillCircle(x + 202 * sx, lavaY, 4.5 * sx);
      });
    } else if (id === 'laundry') {
      this.updaters.push((_dt, t) => {
        fx.clear();
        for (const cx of [197, 309]) {
          const ang = t * 3.4 + (cx === 309 ? 1.5 : 0);
          fx.fillStyle(0xffffff, 0.78);
          fx.fillCircle(
            x + (cx + Math.cos(ang) * 10) * sx,
            y + (242 + Math.sin(ang) * 10) * sy,
            4.5 * sx,
          );
          fx.fillCircle(
            x + (cx - Math.cos(ang) * 8) * sx,
            y + (242 - Math.sin(ang) * 8) * sy,
            3.5 * sx,
          );
        }
      });
    }
  }

  private mountCozyBedroomRoom(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const sx = w / 400;
    const sy = h / 320;
    const floorY = y + 298 * sy;

    // Layer 1: Warm striped cream bedroom wallpaper, wainscoting, night window & oak floor
    const wall = scene.add.graphics().setDepth(12);
    wall.fillStyle(0xfef3de, 1);
    wall.fillRect(x, y, w, h);
    // Subtle warm cream vertical wallpaper stripes
    wall.fillStyle(0xf7e4c2, 0.72);
    for (let st = 0; st < w; st += 34 * sx) {
      wall.fillRect(x + st, y, 16 * sx, 232 * sy);
    }
    // Cozy wood wainscoting & crown trim
    wall.fillStyle(0xe8cfa8, 1);
    wall.fillRect(x, y + 228 * sy, w, 66 * sy);
    wall.fillStyle(0x9b6640, 1);
    wall.fillRect(x, y + 224 * sy, w, 6 * sy);
    // Hardwood floorboards
    wall.fillStyle(0xb87b4b, 1);
    wall.fillRect(x, y + 286 * sy, w, h - 286 * sy);
    wall.lineStyle(2, 0x87532d, 0.55);
    wall.lineBetween(x, y + 298 * sy, x + w, y + 298 * sy);

    // Arched twilight window on upper-left wall (behind waiting area, never blocks passengers!)
    const winX = x + 78 * sx;
    const winY = y + 92 * sy;
    wall.fillStyle(0x1f3557, 1);
    wall.fillRoundedRect(winX - 42 * sx, winY - 56 * sy, 84 * sx, 108 * sy, 16);
    // Crescent moon & tiny stars in window
    wall.fillStyle(0xffe68f, 1);
    wall.fillCircle(winX - 10 * sx, winY - 22 * sy, 12 * sx);
    wall.fillStyle(0x1f3557, 1);
    wall.fillCircle(winX - 4 * sx, winY - 26 * sy, 10 * sx);
    wall.fillStyle(0xfff8dc, 0.9);
    wall.fillCircle(winX + 16 * sx, winY - 30 * sy, 2.5 * sx);
    wall.fillCircle(winX + 22 * sx, winY - 10 * sy, 2 * sx);
    // Window frame & mullions
    wall.lineStyle(4, PALETTE.navyDeep, 1);
    wall.strokeRoundedRect(winX - 42 * sx, winY - 56 * sy, 84 * sx, 108 * sy, 16);
    wall.lineStyle(3, 0xfff3dc, 1);
    wall.lineBetween(winX, winY - 54 * sy, winX, winY + 50 * sy);
    wall.lineBetween(winX - 40 * sx, winY - 4 * sy, winX + 40 * sx, winY - 4 * sy);
    // Soft teal curtain drapes framing window
    wall.fillStyle(PALETTE.teal, 0.95);
    wall.fillRoundedRect(winX - 48 * sx, winY - 58 * sy, 18 * sx, 114 * sy, 6);
    wall.fillRoundedRect(winX + 30 * sx, winY - 58 * sy, 18 * sx, 114 * sy, 6);
    wall.lineStyle(2.5, PALETTE.navyDeep, 1);
    wall.strokeRoundedRect(winX - 48 * sx, winY - 58 * sy, 18 * sx, 114 * sy, 6);
    wall.strokeRoundedRect(winX + 30 * sx, winY - 58 * sy, 18 * sx, 114 * sy, 6);

    // Layer 2: Back wall decor & floor rug (Cozy Room Pack FREE — Goba Games)
    // Round flower rug on the floor under the left/center waiting space
    scene.add
      .image(x + 114 * sx, floorY + 2 * sy, 'cozy_rug_round')
      .setOrigin(0.5, 0.72)
      .setDisplaySize(156 * sx, 54 * sy)
      .setDepth(13);

    // Wall shelf with jars & plant above the bed
    scene.add
      .image(x + 216 * sx, y + 76 * sy, 'cozy_shelf_wall')
      .setOrigin(0.5, 0.5)
      .setDisplaySize(124 * sx, 74 * sy)
      .setDepth(13);

    // Framed wall art beside window
    scene.add
      .image(x + 148 * sx, y + 126 * sy, 'cozy_frame_picture')
      .setOrigin(0.5, 0.5)
      .setDisplaySize(54 * sx, 60 * sy)
      .setDepth(13);

    // Ground shadows under standing furniture
    const shadows = scene.add.graphics().setDepth(13);
    shadows.fillStyle(PALETTE.navyDeep, 0.24);
    shadows.fillEllipse(x + 218 * sx, floorY, 176 * sx, 22 * sy); // Bed shadow
    shadows.fillEllipse(x + 344 * sx, floorY, 96 * sx, 18 * sy); // Wardrobe shadow
    shadows.fillEllipse(x + 132 * sx, floorY, 64 * sx, 14 * sy); // Nightstand shadow
    shadows.fillEllipse(x + 362 * sx, floorY + 4 * sy, 58 * sx, 14 * sy); // Plant shadow

    // Tall Wardrobe against far-right wall
    scene.add
      .image(x + 344 * sx, floorY, 'cozy_wardrobe')
      .setOrigin(0.5, 1)
      .setDisplaySize(102 * sx, 152 * sy)
      .setDepth(14);

    // Cozy Double Bed centered-right (clear of left elevator doorway where passengers stand!)
    scene.add
      .image(x + 224 * sx, floorY + 4 * sy, 'cozy_bed_double')
      .setOrigin(0.5, 1)
      .setDisplaySize(184 * sx, 138 * sy)
      .setDepth(14);

    // Cute sitting Teddy Bear resting on the bed
    scene.add
      .image(x + 244 * sx, floorY - 62 * sy, 'cozy_teddy_bear')
      .setOrigin(0.5, 1)
      .setDisplaySize(44 * sx, 48 * sy)
      .setDepth(15);

    // Nightstand beside the bed with Table Lamp + Alarm Clock
    scene.add
      .image(x + 128 * sx, floorY + 2 * sy, 'cozy_nightstand')
      .setOrigin(0.5, 1)
      .setDisplaySize(66 * sx, 72 * sy)
      .setDepth(14);

    scene.add
      .image(x + 116 * sx, floorY - 56 * sy, 'cozy_lamp_table')
      .setOrigin(0.5, 1)
      .setDisplaySize(48 * sx, 60 * sy)
      .setDepth(15);

    scene.add
      .image(x + 144 * sx, floorY - 58 * sy, 'cozy_clock_alarm')
      .setOrigin(0.5, 1)
      .setDisplaySize(28 * sx, 28 * sy)
      .setDepth(15);

    // Layer 3: Living animated Rubber Plant in far-right foreground corner + pulsing warm lamp glow
    const plant = scene.add
      .image(x + 362 * sx, floorY + 6 * sy, 'cozy_plant_rubber')
      .setOrigin(0.5, 1)
      .setDisplaySize(76 * sx, 102 * sy)
      .setDepth(16);

    const lampFx = scene.add.graphics().setDepth(16);
    const lampCenterX = x + 116 * sx;
    const lampCenterY = floorY - 94 * sy;

    this.updaters.push((_dt, t) => {
      // Subtle gentle leaf sway
      plant.setRotation(Math.sin(t * 1.45) * 0.032);

      // Warm pulsing bedside lamp glow & floating dust motes
      lampFx.clear();
      const glowAlpha = 0.17 + Math.sin(t * 2.0) * 0.045;
      lampFx.fillStyle(PALETTE.gold, glowAlpha);
      lampFx.fillCircle(lampCenterX, lampCenterY, 56 * sx);
      lampFx.fillStyle(0xfff4bd, glowAlpha * 0.85);
      lampFx.fillCircle(lampCenterX, lampCenterY, 26 * sx);

      for (let i = 0; i < 3; i++) {
        const mx = lampCenterX + Math.sin(t * 0.9 + i * 2.1) * 34 * sx;
        const my = lampCenterY - 12 * sy + Math.cos(t * 1.1 + i * 1.7) * 18 * sy;
        lampFx.fillStyle(0xfff8dc, 0.55);
        lampFx.fillCircle(mx, my, 2.2 * sx);
      }
    });
  }

  public update(dt: number): void {
    this.elapsed += dt;
    if (this.cafeRoom) {
      this.cafeRoom.update(dt);
    }
    for (const fn of this.updaters) {
      fn(dt, this.elapsed);
    }
  }
}
