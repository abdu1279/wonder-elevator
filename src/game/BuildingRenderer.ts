import Phaser from 'phaser';
import {
  BALANCE,
  LAYOUT,
  PALETTE,
  floorIndexToY,
  getElevatorSkin,
} from '../config/gameConfig';
import { saveManager } from '../state/saveManager';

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

    this.skyGfx = scene.add.graphics().setDepth(0).setScrollFactor(0);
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

    // Draw floor slabs between levels (rooms themselves are rendered by RoomManager)
    for (let f = 0; f < this.floorCount; f++) {
      const floorBottom = floorIndexToY(f, this.floorCount);
      g.fillStyle(PALETTE.navy, 1);
      g.fillRect(left, floorBottom - 12, width, 16);
      g.fillStyle(PALETTE.gold, 0.55);
      g.fillRect(left + 10, floorBottom - 12, width - 20, 3);
    }

    // Central elevator shaft recess with warm architectural brick texture
    g.fillStyle(0x212c42, 1);
    g.fillRect(shaftLeft, topY - 12, LAYOUT.shaftWidth, bottomY - topY + 12);

    // Subtle warm masonry brick courses inside the shaft
    const brickH = 22;
    const brickW = 44;
    let rowIdx = 0;
    for (let by = topY - 8; by < bottomY - 4; by += brickH) {
      const offsetX = (rowIdx % 2) * (brickW / 2);
      for (let bx = shaftLeft + 14 - offsetX; bx < shaftRight - 14; bx += brickW) {
        const clampedX = Math.max(shaftLeft + 16, bx);
        const clampedW = Math.min(shaftRight - 16, bx + brickW - 4) - clampedX;
        if (clampedW > 6) {
          const shade = ((rowIdx + Math.floor(bx / brickW)) % 3 === 0) ? 0x2d3a54 : 0x27334b;
          g.fillStyle(shade, 0.95);
          g.fillRect(clampedX, by + 2, clampedW, brickH - 4);
        }
      }
      rowIdx++;
    }

    // Cross-braced steel girders & warm wall sconce lamps on every floor inside the shaft
    for (let f = 0; f < this.floorCount; f++) {
      const floorBottom = floorIndexToY(f, this.floorCount);
      const floorTop = floorBottom - LAYOUT.floorHeight;

      // Diagonal steel X-brace behind rails
      g.lineStyle(4, 0x384b6e, 0.55);
      g.lineBetween(shaftLeft + 22, floorTop + 18, shaftRight - 22, floorBottom - 20);
      g.lineBetween(shaftRight - 22, floorTop + 18, shaftLeft + 22, floorBottom - 20);

      // Horizontal steel I-beam strut with rivets
      g.fillStyle(0x324566, 1);
      g.fillRect(shaftLeft + 14, floorBottom - 15, LAYOUT.shaftWidth - 28, 12);
      g.fillStyle(PALETTE.gold, 0.8);
      g.fillCircle(shaftLeft + 28, floorBottom - 9, 3);
      g.fillCircle(shaftRight - 28, floorBottom - 9, 3);
      // Warm brass landing threshold
      g.fillStyle(PALETTE.gold, 0.85);
      g.fillRect(shaftLeft - 4, floorBottom - 15, LAYOUT.shaftWidth + 8, 5);

      // Small framed brass wall lanterns on left & right shaft walls per floor
      const lampY = floorTop + 114;
      for (const isLeftWall of [true, false]) {
        const wallX = isLeftWall ? shaftLeft + 18 : shaftRight - 18;
        const lx = isLeftWall ? shaftLeft + 38 : shaftRight - 38;
        // Soft warm amber glow behind the lantern glass
        g.fillStyle(PALETTE.gold, 0.14);
        g.fillCircle(lx, lampY + 4, 30);
        // Wall mounting plate & horizontal wrought-iron bracket arm
        g.fillStyle(0x162033, 1);
        g.fillRect(isLeftWall ? wallX - 2 : wallX - 4, lampY - 18, 6, 22);
        g.lineStyle(3, 0x162033, 1);
        g.lineBetween(wallX, lampY - 12, lx, lampY - 12);
        // Peaked lantern roof cap
        g.fillStyle(0x1b2840, 1);
        g.fillTriangle(lx - 12, lampY - 8, lx + 12, lampY - 8, lx, lampY - 19);
        g.lineStyle(2, PALETTE.gold, 0.9);
        g.strokeTriangle(lx - 12, lampY - 8, lx + 12, lampY - 8, lx, lampY - 19);
        // Rectangular glass lantern body with visible brass frame
        g.fillStyle(0xfff1b5, 0.92);
        g.fillRoundedRect(lx - 8, lampY - 7, 16, 22, 3);
        // Inner warm candle flame teardrop
        g.fillStyle(0xffb703, 1);
        g.fillEllipse(lx, lampY + 4, 6, 10);
        // Dark outer cage frame & vertical Mullion bar
        g.lineStyle(2.5, 0x162033, 1);
        g.strokeRoundedRect(lx - 8, lampY - 7, 16, 22, 3);
        g.lineStyle(1.5, PALETTE.gold, 0.85);
        g.lineBetween(lx, lampY - 7, lx, lampY + 15);
        // Bottom lantern finial base
        g.fillStyle(0x1b2840, 1);
        g.fillRect(lx - 9, lampY + 15, 18, 4);
        g.fillTriangle(lx - 4, lampY + 19, lx + 4, lampY + 19, lx, lampY + 24);
      }

      // Guide pulley wheels along left rail
      g.fillStyle(PALETTE.gold, 0.85);
      g.fillCircle(shaftLeft + 16, floorTop + 48, 8);
      g.fillStyle(PALETTE.navyDeep, 1);
      g.fillCircle(shaftLeft + 16, floorTop + 48, 3);
    }

    // Vertical shaft guide rails
    g.fillStyle(0x415880, 1);
    g.fillRect(shaftLeft + 10, topY - 12, 9, bottomY - topY + 12);
    g.fillRect(shaftRight - 19, topY - 12, 9, bottomY - topY + 12);

    // Vertical shaft borders
    g.fillStyle(0x2f4366, 1);
    g.fillRect(shaftLeft - 8, topY - 12, 10, bottomY - topY + 12);
    g.fillRect(shaftRight - 2, topY - 12, 10, bottomY - topY + 12);
  }

  private drawCabBody(): void {
    const g = this.cabBodyGfx;
    g.clear();
    const skin = getElevatorSkin(saveManager.get().equippedSkin);

    const w = LAYOUT.cabWidth;
    const h = LAYOUT.cabHeight;
    const halfW = w / 2;

    // Skin-themed interior wall & wainscoting
    g.fillStyle(skin.wallColor, 1);
    g.fillRoundedRect(-halfW, -h, w, h, 16);

    g.fillStyle(skin.panelColor, 1);
    g.fillRect(-halfW + 10, -h + 26, w - 20, h - 44);
    g.fillStyle(skin.wainscotColor, 0.72);
    g.fillRect(-halfW + 10, -82, w - 20, 64);

    // Plush skin carpet strip
    g.fillStyle(skin.carpetColor, 0.95);
    g.fillRect(-halfW + 8, -22, w - 16, 10);

    // Trim handrail inside cab
    g.fillStyle(skin.trimColor, 1);
    g.fillRoundedRect(-halfW + 16, -h * 0.42, w - 32, 7, 3.5);

    // Overhead dome light glow
    g.fillStyle(skin.trimColor, 0.28);
    g.fillTriangle(0, -h + 28, -halfW + 20, -18, halfW - 20, -18);
    g.fillStyle(0xfff5bd, 1);
    g.fillRoundedRect(-38, -h + 24, 76, 14, 7);

    // Outer cab frame & trim
    g.lineStyle(8, skin.frameColor, 1);
    g.strokeRoundedRect(-halfW, -h, w, h, 16);
    g.lineStyle(4, skin.trimColor, 1);
    g.strokeRoundedRect(-halfW + 4, -h + 4, w - 8, h - 8, 12);

    // Floor platform base
    g.fillStyle(skin.frameColor, 1);
    g.fillRoundedRect(-halfW - 4, -16, w + 8, 20, 6);
  }

  private drawCabDoors(): void {
    const skin = getElevatorSkin(saveManager.get().equippedSkin);
    const halfW = LAYOUT.cabWidth / 2 - 8;
    const h = LAYOUT.cabHeight - 36;
    const doorW = halfW;

    const drawHalf = (g: Phaser.GameObjects.Graphics, isLeft: boolean) => {
      g.clear();
      const x = isLeft ? -doorW : 0;
      // Sleek semi-transparent glass-framed elevator doors matching equipped skin!
      g.fillStyle(skin.doorColor, 0.9);
      g.fillRect(x, -h - 10, doorW, 24);
      g.fillRect(x, -56, doorW, 44);
      // Side vertical frames
      g.fillRect(x, -h - 10, 12, h);
      g.fillRect(x + doorW - 12, -h - 10, 12, h);
      // Clear glass pane so passengers aboard stay ALWAYS visible
      g.fillStyle(0xc4eefc, 0.22);
      g.fillRect(x + 12, -h + 14, doorW - 24, h - 70);
      // Subtle diagonal glass reflection streak
      g.lineStyle(4, 0xffffff, 0.28);
      g.lineBetween(x + 20, -h + 56, x + doorW - 22, -h + 24);
      // Skin trim border
      g.lineStyle(3, skin.trimColor, 0.95);
      g.strokeRect(x + 2, -h - 8, doorW - 4, h - 4);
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
    maxCapacity: number = BALANCE.capacity,
  ): void {
    this.time += dt;

    // 1. Sky gradient (Day -> Sunset -> Night -> Dawn), cleanly below HUD
    this.drawSky(dayProgress);

    // 2. Ambient moving details inside apartments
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

    this.drawCapacityPips(usedCapacity, maxCapacity);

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

  private drawCapacityPips(usedCapacity: number, maxCapacity: number): void {
    const g = this.cabCapacityGfx;
    g.clear();
    const y = -LAYOUT.cabHeight + 18;
    const spacing = maxCapacity > 5 ? 18 : 22;
    const startX = -((maxCapacity - 1) * spacing) / 2;
    for (let i = 0; i < maxCapacity; i++) {
      const filled = i < usedCapacity;
      g.fillStyle(filled ? PALETTE.coral : PALETTE.navy, 1);
      g.fillCircle(startX + i * spacing, y, maxCapacity > 5 ? 6 : 7);
      g.lineStyle(2, PALETTE.gold, 1);
      g.strokeCircle(startX + i * spacing, y, maxCapacity > 5 ? 6 : 7);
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
    this.ambientGfx.clear();
  }

  private drawSky(dayProgress: number): void {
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

    // Solid base + gradient strictly below the HUD bar so nothing ever bleeds behind pause button
    g.fillStyle(bottomColor, 1);
    g.fillRect(0, LAYOUT.hudHeight, LAYOUT.width, LAYOUT.height - LAYOUT.hudHeight);
    g.fillGradientStyle(topColor, topColor, bottomColor, bottomColor, 1);
    g.fillRect(0, LAYOUT.hudHeight, LAYOUT.width, LAYOUT.height - LAYOUT.hudHeight);

    // Subtle stars at night strictly below HUD
    if (nightAlpha > 0.05) {
      for (const s of this.stars) {
        if (s.y <= LAYOUT.hudHeight + 12) continue;
        const twinkle = 0.5 + 0.5 * Math.sin(this.time * 2.5 + s.phase);
        g.fillStyle(PALETTE.cream, nightAlpha * (0.35 + twinkle * 0.65));
        g.fillCircle(s.x, s.y, s.radius);
      }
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
