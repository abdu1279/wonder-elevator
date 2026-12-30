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
    } else if (id === 'bedroom') {
      this.updaters.push((_dt, t) => {
        fx.clear();
        const a = 0.18 + Math.sin(t * 1.9 + 0.6) * 0.05;
        fx.fillStyle(PALETTE.gold, a);
        fx.fillCircle(x + 62 * sx, y + 186 * sy, 54 * sx);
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
