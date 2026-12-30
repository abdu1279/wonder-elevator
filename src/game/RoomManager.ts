import Phaser from 'phaser';
import { LAYOUT, PALETTE, floorIndexToY } from '../config/gameConfig';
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
  private elapsed = 0;

  constructor(scene: Phaser.Scene, floorCount: number = LAYOUT.floorCountStart) {
    const leftRoomX = LAYOUT.buildingLeft + 12;
    const shaftLeft = LAYOUT.shaftCenterX - LAYOUT.shaftWidth / 2;
    const shaftRight = LAYOUT.shaftCenterX + LAYOUT.shaftWidth / 2;
    const leftRoomW = shaftLeft - leftRoomX - 10;
    const rightRoomX = shaftRight + 10;
    const rightRoomW = LAYOUT.buildingRight - 12 - rightRoomX;
    const roomH = LAYOUT.floorHeight - 20;

    for (let f = 0; f < floorCount; f++) {
      const pair = BUILDING_LAYOUT[f % BUILDING_LAYOUT.length];
      const floorBottom = floorIndexToY(f, floorCount);
      const floorTop = floorBottom - LAYOUT.floorHeight + 8;

      this.mountRoom(scene, pair.left, leftRoomX, floorTop, leftRoomW, roomH);
      this.mountRoom(scene, pair.right, rightRoomX, floorTop, rightRoomW, roomH);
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

    // Cozy Cafe uses the full 4-layer showcase with curtains, cat, clock, steam, plant, foreground table
    if (id === 'cafe') {
      this.cafeRoom = mountIllustratedCafeRoom(scene, x, y, w, h, 12, 24);
      return;
    }

    // Back wall & detailed illustrated furniture (Depth 12)
    scene.add
      .image(x, y, ROOM_TEXTURES[id])
      .setOrigin(0, 0)
      .setDisplaySize(w, h)
      .setDepth(12);

    // Per-room living animated details (Depth 14..16, behind characters at Depth 22)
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
        // Rising aquarium bubbles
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
        // Rising steam from soup pot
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
        // Warm pulsing glow around banker's lamp
        const a = 0.16 + Math.sin(t * 2.1) * 0.05;
        fx.fillStyle(PALETTE.gold, a);
        fx.fillCircle(x + 348 * sx, y + 186 * sy, 52 * sx);
      });
    } else if (id === 'bedroom') {
      this.updaters.push((_dt, t) => {
        fx.clear();
        // Cozy pulsing bedside lamp glow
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
        // Pulsing ON AIR glow
        const pulse = 0.2 + Math.sin(t * 3.5) * 0.12;
        fx.fillStyle(PALETTE.coral, pulse);
        fx.fillRoundedRect(x + 142 * sx, y + 20 * sy, 130 * sx, 52 * sy, 14);
        // Floating musical note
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
        // Subtle CRT arcade glow & floating lava lamp bubble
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
        // Swirling suds inside both washing machine portholes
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
