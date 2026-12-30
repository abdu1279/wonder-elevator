import Phaser from 'phaser';
import {
  BALANCE,
  BASE_FLOORS,
  LAYOUT,
  PALETTE,
  floorIndexToY,
  type FloorTheme,
} from '../config/gameConfig';

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
}

interface Star {
  x: number;
  y: number;
  radius: number;
  phase: number;
}

export class BuildingRenderer {
  private readonly scene: Phaser.Scene;
  private readonly floorCount: number;

  // Layered graphics
  private skyGfx: Phaser.GameObjects.Graphics;
  private staticBuildingGfx: Phaser.GameObjects.Graphics;
  private ambientGfx: Phaser.GameObjects.Graphics;
  private shaftDynamicGfx: Phaser.GameObjects.Graphics;
  private cabContainer: Phaser.GameObjects.Container;
  private cabBodyGfx: Phaser.GameObjects.Graphics;
  private cabDoorLeft: Phaser.GameObjects.Graphics;
  private cabDoorRight: Phaser.GameObjects.Graphics;
  private cabPassengerLayer: Phaser.GameObjects.Container;
  private cabCapacityGfx: Phaser.GameObjects.Graphics;
  private floorIndicators: {
    floor: number;
    bg: Phaser.GameObjects.Arc;
    label: Phaser.GameObjects.Text;
  }[] = [];

  private clouds: Cloud[] = [
    { x: 180, y: 120, scale: 1.0, speed: 14 },
    { x: 740, y: 88, scale: 0.82, speed: 10 },
    { x: 960, y: 170, scale: 0.68, speed: 18 },
  ];

  private stars: Star[] = Array.from({ length: 28 }, (_, i) => ({
    x: 40 + ((i * 197) % 1000),
    y: 30 + ((i * 89) % 240),
    radius: 2 + (i % 3),
    phase: i * 0.7,
  }));

  private squashScaleX = 1;
  private squashScaleY = 1;
  private time = 0;

  constructor(scene: Phaser.Scene, floorCount: number = LAYOUT.floorCountStart) {
    this.scene = scene;
    this.floorCount = floorCount;

    this.skyGfx = scene.add.graphics().setDepth(0);
    this.staticBuildingGfx = scene.add.graphics().setDepth(10);
    this.ambientGfx = scene.add.graphics().setDepth(12);
    this.shaftDynamicGfx = scene.add.graphics().setDepth(15);

    this.cabContainer = scene.add.container(LAYOUT.shaftCenterX, floorIndexToY(0, floorCount));
    this.cabContainer.setDepth(20);

    this.cabBodyGfx = scene.add.graphics();
    this.cabPassengerLayer = scene.add.container(0, 0);
    this.cabDoorLeft = scene.add.graphics();
    this.cabDoorRight = scene.add.graphics();
    this.cabCapacityGfx = scene.add.graphics();

    this.cabContainer.add([
      this.cabBodyGfx,
      this.cabPassengerLayer,
      this.cabDoorLeft,
      this.cabDoorRight,
      this.cabCapacityGfx,
    ]);

    this.drawStaticBuilding();
    this.drawCabBody();
    this.drawCabDoors();
    this.createFloorIndicators();
    this.update(0, 0, floorIndexToY(0, floorCount), 1, 0, 0, 0, 0);
  }

  public getCabPassengerLayer(): Phaser.GameObjects.Container {
    return this.cabPassengerLayer;
  }

  public getCabContainer(): Phaser.GameObjects.Container {
    return this.cabContainer;
  }

  public triggerArrivalSquash(impactSpeed: number, reducedMotion: boolean): void {
    if (reducedMotion) return;
    const strength = Math.min(0.11, 0.035 + (impactSpeed / BALANCE.elevatorMaxSpeed) * 0.075);
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 240,
      ease: 'Back.easeOut',
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        const wave = Math.sin(v * Math.PI);
        this.squashScaleX = 1 + wave * strength;
        this.squashScaleY = 1 - wave * strength;
      },
      onComplete: () => {
        this.squashScaleX = 1;
        this.squashScaleY = 1;
      },
    });
  }

  private drawStaticBuilding(): void {
    const g = this.staticBuildingGfx;
    g.clear();

    const left = LAYOUT.buildingLeft;
    const right = LAYOUT.buildingRight;
    const width = LAYOUT.buildingWidth;
    const topY = floorIndexToY(this.floorCount - 1, this.floorCount) - LAYOUT.floorHeight;
    const bottomY = LAYOUT.groundY;
    const shaftLeft = LAYOUT.shaftCenterX - LAYOUT.shaftWidth / 2;
    const shaftRight = LAYOUT.shaftCenterX + LAYOUT.shaftWidth / 2;

    // Street / ground sidewalk
    g.fillStyle(0x2d3b55, 1);
    g.fillRect(0, bottomY, LAYOUT.width, LAYOUT.height - bottomY);
    g.fillStyle(0x3e4f6e, 1);
    g.fillRect(0, bottomY, LAYOUT.width, 26);
    g.fillStyle(PALETTE.gold, 0.55);
    g.fillRect(0, bottomY + 26, LAYOUT.width, 6);

    // Outer brick/masonry building frame
    g.fillStyle(PALETTE.navy, 1);
    g.fillRoundedRect(left - 14, topY - 26, width + 28, bottomY - topY + 28, {
      tl: 24,
      tr: 24,
      bl: 0,
      br: 0,
    });

    // Ornate roof cornice tucked neatly under HUD
    g.fillStyle(0x33476b, 1);
    g.fillRoundedRect(left - 18, topY - 30, width + 36, 26, 10);
    g.fillStyle(PALETTE.gold, 1);
    g.fillRect(left - 14, topY - 12, width + 28, 7);

    // Pulley wheel housing centered at top of shaft
    g.fillStyle(0x2b3e5e, 1);
    g.fillRoundedRect(shaftLeft - 10, topY - 34, LAYOUT.shaftWidth + 20, 32, {
      tl: 14,
      tr: 14,
      bl: 0,
      br: 0,
    });
    g.lineStyle(4, PALETTE.gold, 1);
    g.strokeRoundedRect(shaftLeft - 10, topY - 34, LAYOUT.shaftWidth + 20, 32, {
      tl: 14,
      tr: 14,
      bl: 0,
      br: 0,
    });
    // Pulley wheel
    g.fillStyle(PALETTE.gold, 1);
    g.fillCircle(LAYOUT.shaftCenterX, topY - 18, 13);
    g.fillStyle(PALETTE.navy, 1);
    g.fillCircle(LAYOUT.shaftCenterX, topY - 18, 5);

    // Draw each apartment floor (left room + right room)
    for (let f = 0; f < this.floorCount; f++) {
      const theme = BASE_FLOORS[f % BASE_FLOORS.length];
      const floorBottom = floorIndexToY(f, this.floorCount);
      const floorTop = floorBottom - LAYOUT.floorHeight;

      const leftRoomX = left + 12;
      const leftRoomW = shaftLeft - leftRoomX - 10;
      const rightRoomX = shaftRight + 10;
      const rightRoomW = right - 12 - rightRoomX;

      this.drawApartmentRoom(g, leftRoomX, floorTop + 10, leftRoomW, LAYOUT.floorHeight - 22, theme, 'left');
      this.drawApartmentRoom(g, rightRoomX, floorTop + 10, rightRoomW, LAYOUT.floorHeight - 22, theme, 'right');

      // Floor slab between levels
      g.fillStyle(PALETTE.navy, 1);
      g.fillRect(left, floorBottom - 14, width, 16);
      g.fillStyle(theme.floorWood, 1);
      g.fillRect(leftRoomX, floorBottom - 16, leftRoomW, 10);
      g.fillRect(rightRoomX, floorBottom - 16, rightRoomW, 10);
    }

    // Central elevator shaft recess
    g.fillStyle(0x162033, 1);
    g.fillRect(shaftLeft, topY - 12, LAYOUT.shaftWidth, bottomY - topY + 12);

    // Vertical shaft guide rails
    g.fillStyle(0x2c3e5e, 1);
    g.fillRect(shaftLeft + 10, topY - 12, 8, bottomY - topY + 12);
    g.fillRect(shaftRight - 18, topY - 12, 8, bottomY - topY + 12);

    // Horizontal steel struts inside shaft
    for (let f = 0; f < this.floorCount; f++) {
      const floorBottom = floorIndexToY(f, this.floorCount);
      g.fillStyle(0x23324d, 0.9);
      g.fillRect(shaftLeft + 18, floorBottom - 12, LAYOUT.shaftWidth - 36, 10);
      // Warm brass landing threshold
      g.fillStyle(PALETTE.gold, 0.75);
      g.fillRect(shaftLeft - 4, floorBottom - 14, LAYOUT.shaftWidth + 8, 5);
    }

    // Vertical shaft borders
    g.fillStyle(0x2f4366, 1);
    g.fillRect(shaftLeft - 8, topY - 12, 10, bottomY - topY + 12);
    g.fillRect(shaftRight - 2, topY - 12, 10, bottomY - topY + 12);
  }

  private drawApartmentRoom(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    theme: FloorTheme,
    side: 'left' | 'right',
  ): void {
    // Wall fill
    g.fillStyle(theme.wallColor, 1);
    g.fillRect(x, y, w, h);

    // Wallpaper vertical stripes
    g.fillStyle(theme.stripeColor, 0.65);
    for (let sx = x + 16; sx < x + w - 10; sx += 34) {
      g.fillRect(sx, y, 12, h - 52);
    }

    // Lower wainscoting / chair rail
    g.fillStyle(theme.wallAccent, 0.9);
    g.fillRect(x, y + h - 54, w, 54);
    g.fillStyle(theme.trimColor, 0.5);
    g.fillRect(x, y + h - 56, w, 5);

    // Ceiling crown molding
    g.fillStyle(0xffffff, 0.45);
    g.fillRect(x, y, w, 10);

    // Cozy rug on floor
    g.fillStyle(theme.rugColor, 0.85);
    g.fillRoundedRect(x + 36, y + h - 14, w - 72, 12, 4);

    // Window showing soft sky tint
    const winW = 86;
    const winH = 98;
    const winX = side === 'left' ? x + 28 : x + w - 28 - winW;
    const winY = y + 40;
    g.fillStyle(0x9bd6e8, 0.85);
    g.fillRoundedRect(winX, winY, winW, winH, 8);
    g.fillStyle(0xffffff, 0.35);
    g.fillRect(winX + 10, winY + 10, 18, winH - 20);
    g.lineStyle(5, theme.trimColor, 1);
    g.strokeRoundedRect(winX, winY, winW, winH, 8);
    g.lineBetween(winX + winW / 2, winY, winX + winW / 2, winY + winH);
    g.lineBetween(winX, winY + winH / 2, winX + winW, winY + winH / 2);

    // Room-specific vector furniture
    const furnX = side === 'left' ? x + 136 : x + 24;
    if (theme.style === 'lobby') {
      // Reception desk & potted palm
      g.fillStyle(0x8c5a3c, 1);
      g.fillRoundedRect(furnX, y + h - 78, 124, 72, 8);
      g.fillStyle(PALETTE.gold, 1);
      g.fillRect(furnX - 4, y + h - 82, 132, 10);
      // Brass bell on desk
      g.fillStyle(PALETTE.gold, 1);
      g.fillCircle(furnX + 62, y + h - 88, 10);
      // Potted plant
      const px = side === 'left' ? x + w - 42 : x + w - 42;
      g.fillStyle(PALETTE.coral, 1);
      g.fillRoundedRect(px - 16, y + h - 42, 32, 36, 6);
      g.fillStyle(PALETTE.teal, 1);
      g.fillCircle(px, y + h - 58, 22);
      g.fillCircle(px - 12, y + h - 48, 14);
      g.fillCircle(px + 12, y + h - 48, 14);
    } else if (theme.style === 'cozy') {
      // Plush coral sofa
      g.fillStyle(PALETTE.coral, 1);
      g.fillRoundedRect(furnX, y + h - 66, 138, 56, 14);
      g.fillStyle(0xd95547, 1);
      g.fillRoundedRect(furnX + 10, y + h - 88, 118, 34, 12);
      // Cushion
      g.fillStyle(PALETTE.gold, 1);
      g.fillRoundedRect(furnX + 20, y + h - 70, 32, 24, 8);
      // Framed picture above sofa
      g.fillStyle(PALETTE.navy, 1);
      g.fillRect(furnX + 34, y + 36, 70, 52);
      g.fillStyle(PALETTE.cream, 1);
      g.fillRect(furnX + 40, y + 42, 58, 40);
      g.fillStyle(PALETTE.teal, 1);
      g.fillTriangle(furnX + 44, y + 80, furnX + 68, y + 50, furnX + 94, y + 80);
    } else if (theme.style === 'kitchen') {
      // Counter & cabinets
      g.fillStyle(0xfff8eb, 1);
      g.fillRoundedRect(furnX, y + h - 80, 140, 74, 6);
      g.fillStyle(0xb07d56, 1);
      g.fillRect(furnX - 4, y + h - 84, 148, 10);
      // Upper cabinet
      g.fillStyle(PALETTE.teal, 0.9);
      g.fillRoundedRect(furnX + 8, y + 26, 124, 52, 8);
      g.fillStyle(PALETTE.gold, 1);
      g.fillCircle(furnX + 54, y + 54, 4);
      g.fillCircle(furnX + 86, y + 54, 4);
      // Coral kettle on counter
      g.fillStyle(PALETTE.coral, 1);
      g.fillRoundedRect(furnX + 28, y + h - 110, 34, 28, 10);
    } else if (theme.style === 'studio') {
      // Bookcase
      g.fillStyle(0x6f4528, 1);
      g.fillRoundedRect(furnX, y + h - 148, 96, 142, 8);
      const bookColors = [PALETTE.coral, PALETTE.teal, PALETTE.gold, PALETTE.navy];
      for (let row = 0; row < 3; row++) {
        const sy = y + h - 134 + row * 44;
        g.fillStyle(0x4d2e1a, 1);
        g.fillRect(furnX + 8, sy + 28, 80, 6);
        for (let b = 0; b < 5; b++) {
          g.fillStyle(bookColors[(row + b) % bookColors.length], 1);
          g.fillRect(furnX + 12 + b * 15, sy + 4, 12, 24);
        }
      }
      // Small easel
      g.lineStyle(5, 0x8c5a3c, 1);
      g.lineBetween(furnX + 126, y + h - 10, furnX + 144, y + h - 98);
      g.lineBetween(furnX + 162, y + h - 10, furnX + 144, y + h - 98);
      g.fillStyle(PALETTE.cream, 1);
      g.fillRect(furnX + 122, y + h - 100, 44, 38);
      g.fillStyle(PALETTE.gold, 1);
      g.fillCircle(furnX + 144, y + h - 82, 10);
    } else {
      // Botanical loft shelves & terracotta pots
      g.fillStyle(0x8c5a3c, 1);
      g.fillRect(furnX, y + h - 72, 140, 10);
      g.fillRect(furnX + 14, y + h - 62, 10, 56);
      g.fillRect(furnX + 116, y + h - 62, 10, 56);
      for (let i = 0; i < 3; i++) {
        const px = furnX + 26 + i * 44;
        g.fillStyle(PALETTE.coral, 1);
        g.fillRoundedRect(px - 12, y + h - 98, 24, 26, 5);
        g.fillStyle(PALETTE.teal, 1);
        g.fillCircle(px, y + h - 112, 16);
      }
    }
  }

  private drawCabBody(): void {
    const g = this.cabBodyGfx;
    g.clear();

    const w = LAYOUT.cabWidth;
    const h = LAYOUT.cabHeight;
    const halfW = w / 2;

    // Warm cream & wood interior
    g.fillStyle(PALETTE.cream, 1);
    g.fillRoundedRect(-halfW, -h, w, h, 16);

    // Subtle warm interior wall panel
    g.fillStyle(0xf5e2be, 1);
    g.fillRect(-halfW + 12, -h + 26, w - 24, h - 46);

    // Brass handrail inside cab
    g.fillStyle(PALETTE.gold, 1);
    g.fillRoundedRect(-halfW + 18, -h * 0.42, w - 36, 8, 4);

    // Overhead dome light glow
    g.fillStyle(PALETTE.gold, 0.25);
    g.fillTriangle(0, -h + 26, -halfW + 24, -18, halfW - 24, -18);
    g.fillStyle(PALETTE.gold, 1);
    g.fillRoundedRect(-36, -h + 14, 72, 16, 8);

    // Outer navy & brass cab frame
    g.lineStyle(8, PALETTE.navy, 1);
    g.strokeRoundedRect(-halfW, -h, w, h, 16);
    g.lineStyle(4, PALETTE.gold, 1);
    g.strokeRoundedRect(-halfW + 4, -h + 4, w - 8, h - 8, 12);

    // Floor platform base
    g.fillStyle(PALETTE.navy, 1);
    g.fillRoundedRect(-halfW - 4, -16, w + 8, 20, 6);
  }

  private drawCabDoors(): void {
    const halfW = LAYOUT.cabWidth / 2 - 8;
    const h = LAYOUT.cabHeight - 30;
    const doorW = halfW;

    const drawHalf = (g: Phaser.GameObjects.Graphics, isLeft: boolean) => {
      g.clear();
      const x = isLeft ? -doorW : 0;
      g.fillStyle(0x364c73, 0.96);
      g.fillRect(x, -h - 14, doorW, h);
      g.lineStyle(3, PALETTE.gold, 0.9);
      g.strokeRect(x + 2, -h - 12, doorW - 4, h - 4);
      // Glass peek window
      g.fillStyle(0x9bd6e8, 0.35);
      g.fillRoundedRect(x + 18, -h + 16, doorW - 36, 74, 10);
      g.lineStyle(2, PALETTE.cream, 0.5);
      g.strokeRoundedRect(x + 18, -h + 16, doorW - 36, 74, 10);
    };

    drawHalf(this.cabDoorLeft, true);
    drawHalf(this.cabDoorRight, false);
  }

  private createFloorIndicators(): void {
    for (let f = 0; f < this.floorCount; f++) {
      const floorBottom = floorIndexToY(f, this.floorCount);
      const y = floorBottom - LAYOUT.floorHeight + 34;

      const bg = this.scene.add
        .circle(LAYOUT.shaftCenterX, y, 22, PALETTE.navy, 1)
        .setStrokeStyle(4, PALETTE.gold, 1)
        .setDepth(26);

      const label = this.scene.add
        .text(LAYOUT.shaftCenterX, y, `${f + 1}`, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '26px',
          fontStyle: '800',
          color: PALETTE.creamHex,
        })
        .setOrigin(0.5)
        .setDepth(27);

      this.floorIndicators.push({ floor: f, bg, label });
    }
  }

  public update(
    dt: number,
    dayProgress: number,
    elevatorY: number,
    doorProgress: number,
    cableSwing: number,
    currentFloor: number,
    targetFloor: number,
    usedCapacity: number,
  ): void {
    this.time += dt;

    // 1. Sky gradient (Day -> Sunset -> Night -> Dawn)
    this.drawSky(dayProgress, dt);

    // 2. Ambient moving details inside apartments (swaying lamps, clock hands, steam)
    this.drawAmbientDetails();

    // 3. Shaft cable & counterweight
    this.drawShaftDynamics(elevatorY, cableSwing);

    // 4. Elevator cab transform + doors + capacity pips
    this.cabContainer.setPosition(LAYOUT.shaftCenterX, elevatorY);
    this.cabContainer.setScale(this.squashScaleX, this.squashScaleY);

    const halfW = LAYOUT.cabWidth / 2 - 8;
    const openScale = Math.max(0.06, 1 - doorProgress * 0.92);
    this.cabDoorLeft.setPosition(-halfW * (1 - openScale), 0);
    this.cabDoorLeft.setScale(openScale, 1);
    this.cabDoorRight.setPosition(halfW * (1 - openScale), 0);
    this.cabDoorRight.setScale(openScale, 1);

    this.drawCapacityPips(usedCapacity);

    // 5. Floor indicator highlights
    for (const ind of this.floorIndicators) {
      if (ind.floor === currentFloor) {
        ind.bg.setFillStyle(PALETTE.teal, 1);
        ind.bg.setStrokeStyle(4, PALETTE.cream, 1);
      } else if (ind.floor === targetFloor) {
        ind.bg.setFillStyle(PALETTE.gold, 1);
        ind.bg.setStrokeStyle(4, PALETTE.navy, 1);
      } else {
        ind.bg.setFillStyle(PALETTE.navy, 1);
        ind.bg.setStrokeStyle(3, PALETTE.gold, 0.7);
      }
    }
  }

  private drawCapacityPips(usedCapacity: number): void {
    const g = this.cabCapacityGfx;
    g.clear();
    const y = -LAYOUT.cabHeight + 18;
    const spacing = 22;
    const startX = -((BALANCE.capacity - 1) * spacing) / 2;
    for (let i = 0; i < BALANCE.capacity; i++) {
      const filled = i < usedCapacity;
      g.fillStyle(filled ? PALETTE.coral : PALETTE.navy, 1);
      g.fillCircle(startX + i * spacing, y, 7);
      g.lineStyle(2, PALETTE.gold, 1);
      g.strokeCircle(startX + i * spacing, y, 7);
    }
  }

  private drawShaftDynamics(elevatorY: number, cableSwing: number): void {
    const g = this.shaftDynamicGfx;
    g.clear();

    const topY = floorIndexToY(this.floorCount - 1, this.floorCount) - LAYOUT.floorHeight - 18;
    const bottomY = LAYOUT.groundY;
    const cabTopY = elevatorY - LAYOUT.cabHeight;

    // Counterweight moving inversely
    const norm = (elevatorY - (topY + LAYOUT.floorHeight)) / Math.max(1, bottomY - (topY + LAYOUT.floorHeight));
    const cwY = topY + 120 + (1 - Math.max(0, Math.min(1, norm))) * (bottomY - topY - 220);
    g.fillStyle(0x3f547a, 0.85);
    g.fillRoundedRect(LAYOUT.shaftCenterX + 76, cwY - 40, 26, 80, 6);
    g.lineStyle(2, PALETTE.gold, 0.45);
    g.strokeRoundedRect(LAYOUT.shaftCenterX + 76, cwY - 40, 26, 80, 6);

    // Swinging braided steel cable from pulley to cab roof
    const swayOffset = Math.max(-22, Math.min(22, cableSwing * 28));
    const midY = (topY + cabTopY) / 2;
    const curve = new Phaser.Curves.QuadraticBezier(
      new Phaser.Math.Vector2(LAYOUT.shaftCenterX, topY),
      new Phaser.Math.Vector2(LAYOUT.shaftCenterX + swayOffset, midY),
      new Phaser.Math.Vector2(LAYOUT.shaftCenterX, cabTopY),
    );
    g.lineStyle(5, 0x9fb3d4, 0.9);
    curve.draw(g, 16);
    g.lineStyle(2, PALETTE.gold, 0.5);
    curve.draw(g, 16);
  }

  private drawAmbientDetails(): void {
    const g = this.ambientGfx;
    g.clear();

    const sway = Math.sin(this.time * 1.8) * 6;
    const left = LAYOUT.buildingLeft + 12;
    const shaftLeft = LAYOUT.shaftCenterX - LAYOUT.shaftWidth / 2;
    const shaftRight = LAYOUT.shaftCenterX + LAYOUT.shaftWidth / 2;

    for (let f = 0; f < this.floorCount; f++) {
      const floorBottom = floorIndexToY(f, this.floorCount);
      const floorTop = floorBottom - LAYOUT.floorHeight + 10;

      // Gently swaying ceiling pendant lamp on each floor (right room)
      const lampX = shaftRight + 170;
      g.lineStyle(3, PALETTE.navy, 0.7);
      g.lineBetween(lampX, floorTop, lampX + sway * 0.5, floorTop + 34);
      g.fillStyle(PALETTE.gold, 0.95);
      g.fillCircle(lampX + sway * 0.5, floorTop + 38, 12);
      g.fillStyle(PALETTE.gold, 0.16);
      g.fillCircle(lampX + sway * 0.5, floorTop + 44, 32);

      // Subtle rising steam puff in Kitchen (Floor 3, index 2)
      if (f === 2) {
        const steamOffset = (this.time * 22) % 28;
        const alpha = 1 - steamOffset / 28;
        g.fillStyle(0xffffff, alpha * 0.55);
        g.fillCircle(left + 178 + Math.sin(this.time * 3) * 4, floorBottom - 130 - steamOffset, 7);
        g.fillCircle(left + 186 - Math.sin(this.time * 3) * 4, floorBottom - 142 - steamOffset, 5);
      }

      // Ticking wall clock in Living Room (Floor 2, index 1)
      if (f === 1) {
        const cx = shaftLeft - 68;
        const cy = floorTop + 66;
        g.fillStyle(PALETTE.cream, 1);
        g.fillCircle(cx, cy, 18);
        g.lineStyle(3, PALETTE.navy, 1);
        g.strokeCircle(cx, cy, 18);
        const angle = this.time * 1.2;
        g.lineStyle(2.5, PALETTE.coral, 1);
        g.lineBetween(cx, cy, cx + Math.cos(angle) * 12, cy + Math.sin(angle) * 12);
      }
    }
  }

  private drawSky(dayProgress: number, dt: number): void {
    const g = this.skyGfx;
    g.clear();

    // Keyframes: 0.0 Day -> 0.45 Sunset -> 0.72 Night -> 1.0 Day
    let topColor: number;
    let bottomColor: number;
    let nightAlpha = 0;

    if (dayProgress < 0.45) {
      const k = dayProgress / 0.45;
      topColor = lerpColor(0x4ea8de, 0xe76f51, k);
      bottomColor = lerpColor(0xcaf0f8, 0xf4a261, k);
    } else if (dayProgress < 0.72) {
      const k = (dayProgress - 0.45) / 0.27;
      topColor = lerpColor(0xe76f51, 0x16213e, k);
      bottomColor = lerpColor(0xf4a261, 0x23324d, k);
      nightAlpha = k;
    } else {
      const k = (dayProgress - 0.72) / 0.28;
      topColor = lerpColor(0x16213e, 0x4ea8de, k);
      bottomColor = lerpColor(0x23324d, 0xcaf0f8, k);
      nightAlpha = 1 - k;
    }

    g.fillGradientStyle(topColor, topColor, bottomColor, bottomColor, 1);
    g.fillRect(0, 0, LAYOUT.width, LAYOUT.height);

    // Stars at night
    if (nightAlpha > 0.05) {
      for (const s of this.stars) {
        const twinkle = 0.5 + 0.5 * Math.sin(this.time * 2.5 + s.phase);
        g.fillStyle(PALETTE.cream, nightAlpha * (0.35 + twinkle * 0.65));
        g.fillCircle(s.x, s.y, s.radius);
      }
    }

    // Sun / Moon arc
    const celestialX = 140 + dayProgress * 800;
    const celestialY = 145 - Math.sin(dayProgress * Math.PI) * 65;
    if (nightAlpha < 0.6) {
      g.fillStyle(PALETTE.gold, 0.24);
      g.fillCircle(celestialX, celestialY, 54);
      g.fillStyle(PALETTE.gold, 1);
      g.fillCircle(celestialX, celestialY, 34);
    } else {
      g.fillStyle(PALETTE.cream, 0.95);
      g.fillCircle(celestialX, celestialY, 28);
      g.fillStyle(topColor, 1);
      g.fillCircle(celestialX + 10, celestialY - 6, 24);
    }

    // Drifting clouds
    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > LAYOUT.width + 120) c.x = -120;
      g.fillStyle(0xffffff, 0.65 - nightAlpha * 0.4);
      g.fillCircle(c.x, c.y, 28 * c.scale);
      g.fillCircle(c.x + 28 * c.scale, c.y - 8 * c.scale, 34 * c.scale);
      g.fillCircle(c.x + 60 * c.scale, c.y, 24 * c.scale);
    }
  }
}

function lerpColor(a: number, b: number, t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const rr = Math.round(ar + (br - ar) * clamped);
  const rg = Math.round(ag + (bg - ag) * clamped);
  const rb = Math.round(ab + (bb - ab) * clamped);
  return (rr << 16) | (rg << 8) | rb;
}
