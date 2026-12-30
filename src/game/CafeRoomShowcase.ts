import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';

export interface AnimatedCafeRoom {
  backLayer: Phaser.GameObjects.Container;
  fgLayer: Phaser.GameObjects.Container;
  update: (dt: number) => void;
  destroy: () => void;
}

/**
 * Renders the fully illustrated Cozy Cafe room with 4 depth layers:
 * 1. Back wall & detailed furniture (art_cafe_back)
 * 2. Animated midground props (curtains, ticking clock, glowing Edison lamps,
 *    swaying Monstera plant, sleeping cat, rising steam)
 * 3. (Caller places Kenney character between backLayer depth and fgLayer depth)
 * 4. Foreground bistro table with steaming latte & hanging ivy (art_cafe_fg)
 */
export function mountIllustratedCafeRoom(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  backDepth: number,
  fgDepth: number,
): AnimatedCafeRoom {
  const sx = width / 400;
  const sy = height / 320;

  const backLayer = scene.add.container(x, y).setDepth(backDepth);
  const fgLayer = scene.add.container(x, y).setDepth(fgDepth);

  // Layer 1: Detailed SVG room background & furniture
  const backImg = scene.add.image(0, 0, 'art_cafe_back').setOrigin(0, 0);
  backImg.setDisplaySize(width, height);
  backLayer.add(backImg);

  // Layer 2: Animated life props
  // 2a. Swaying curtains framing the arched window
  const curtainLeft = scene.add.image(20 * sx, 34 * sy, 'art_prop_curtain').setOrigin(0.15, 0);
  curtainLeft.setDisplaySize(32 * sx, 132 * sy);
  const curtainRight = scene.add.image(124 * sx, 34 * sy, 'art_prop_curtain').setOrigin(0.15, 0);
  curtainRight.setDisplaySize(32 * sx, 132 * sy);
  curtainRight.setFlipX(true);
  backLayer.add([curtainLeft, curtainRight]);

  // 2b. Vintage ticking brass wall clock (between chalkboard and right art)
  const clockX = 338 * sx;
  const clockY = 66 * sy;
  const clockFace = scene.add.image(clockX, clockY, 'art_prop_clock').setOrigin(0.5);
  clockFace.setDisplaySize(50 * sx, 50 * sy);
  const clockHands = scene.add.graphics();
  backLayer.add([clockFace, clockHands]);

  // 2c. Two glowing hanging Edison pendant lamps with gentle sway & warm glow pulse
  const lamp1 = scene.add.image(195 * sx, 0, 'art_prop_lamp').setOrigin(0.5, 0);
  lamp1.setDisplaySize(66 * sx, 80 * sy);
  const lamp2 = scene.add.image(296 * sx, 0, 'art_prop_lamp').setOrigin(0.5, 0);
  lamp2.setDisplaySize(62 * sx, 74 * sy);
  const lampGlowGfx = scene.add.graphics();
  backLayer.add([lampGlowGfx, lamp1, lamp2]);

  // 2d. Detailed potted Monstera plant with leaves, stems, pot & gentle sway
  const plant = scene.add.image(118 * sx, 294 * sy, 'art_prop_plant').setOrigin(0.5, 1);
  plant.setDisplaySize(90 * sx, 108 * sy);
  backLayer.add(plant);

  // 2e. Cozy sleeping tabby cat on teal cushion (breathing + wagging tail)
  const catX = 342 * sx;
  const catY = 295 * sy;
  const catTail = scene.add.graphics();
  const cat = scene.add.image(catX, catY, 'art_prop_cat').setOrigin(0.5, 1);
  cat.setDisplaySize(84 * sx, 62 * sy);
  backLayer.add([catTail, cat]);

  // 2f. Rising steam graphics (over espresso machine & foreground latte)
  const steamGfx = scene.add.graphics();
  fgLayer.add(steamGfx);

  // Layer 4: Foreground bistro table & trailing ivy
  const fgImg = scene.add.image(0, 0, 'art_cafe_fg').setOrigin(0, 0);
  fgImg.setDisplaySize(width, height);
  fgLayer.add(fgImg);

  let elapsed = 0;

  const update = (dt: number) => {
    elapsed += dt;

    // Gentle sway for curtains, lamps, and plant
    curtainLeft.setRotation(Math.sin(elapsed * 1.4) * 0.045);
    curtainRight.setRotation(-Math.sin(elapsed * 1.4 + 0.5) * 0.045);
    lamp1.setRotation(Math.sin(elapsed * 1.15) * 0.04);
    lamp2.setRotation(Math.sin(elapsed * 1.15 + 1.1) * 0.04);
    plant.setRotation(Math.sin(elapsed * 1.6) * 0.032);

    // Subtle cat breathing + tail curl wag
    const breath = 1 + Math.sin(elapsed * 2.2) * 0.028;
    cat.setDisplaySize(84 * sx, 62 * sy * breath);
    catTail.clear();
    const tailWag = Math.sin(elapsed * 2.8) * 6 * sx;
    catTail.lineStyle(5 * sx, 0xd9822b, 1);
    catTail.beginPath();
    catTail.moveTo(catX + 22 * sx, catY - 16 * sy);
    catTail.lineTo(catX + 34 * sx + tailWag * 0.5, catY - 26 * sy);
    catTail.lineTo(catX + 30 * sx + tailWag, catY - 36 * sy);
    catTail.strokePath();

    // Ticking wall clock hands
    clockHands.clear();
    const secAngle = Math.floor(elapsed * 2) * (Math.PI / 6) - Math.PI / 2;
    const minAngle = elapsed * 0.15 - Math.PI / 2;
    clockHands.lineStyle(2.6 * sx, PALETTE.navy, 1);
    clockHands.lineBetween(
      clockX,
      clockY,
      clockX + Math.cos(minAngle) * 12 * sx,
      clockY + Math.sin(minAngle) * 12 * sy,
    );
    clockHands.lineStyle(2 * sx, PALETTE.coral, 1);
    clockHands.lineBetween(
      clockX,
      clockY,
      clockX + Math.cos(secAngle) * 15 * sx,
      clockY + Math.sin(secAngle) * 15 * sy,
    );

    // Warm pulsing light cones under lamps
    lampGlowGfx.clear();
    const glowAlpha = 0.12 + Math.sin(elapsed * 2.4) * 0.03;
    lampGlowGfx.fillStyle(PALETTE.gold, glowAlpha);
    lampGlowGfx.fillTriangle(
      195 * sx,
      46 * sy,
      125 * sx,
      210 * sy,
      265 * sx,
      210 * sy,
    );
    lampGlowGfx.fillTriangle(
      296 * sx,
      44 * sy,
      235 * sx,
      205 * sy,
      360 * sx,
      205 * sy,
    );

    // Rising espresso & latte steam puffs
    steamGfx.clear();
    for (let i = 0; i < 3; i++) {
      const p1 = ((elapsed * 0.55 + i * 0.33) % 1);
      const alpha1 = Math.sin(p1 * Math.PI) * 0.58;
      steamGfx.fillStyle(0xffffff, alpha1);
      steamGfx.fillCircle(
        (198 + Math.sin(elapsed * 3 + i * 2) * 5) * sx,
        (142 - p1 * 34) * sy,
        (4 + p1 * 5) * sx,
      );

      const p2 = ((elapsed * 0.5 + i * 0.33 + 0.15) % 1);
      const alpha2 = Math.sin(p2 * Math.PI) * 0.55;
      steamGfx.fillStyle(0xffffff, alpha2);
      steamGfx.fillCircle(
        (56 + Math.sin(elapsed * 2.8 + i * 2) * 4) * sx,
        (238 - p2 * 30) * sy,
        (3.5 + p2 * 4.5) * sx,
      );
    }
  };

  update(0);

  return {
    backLayer,
    fgLayer,
    update,
    destroy: () => {
      backLayer.destroy();
      fgLayer.destroy();
    },
  };
}
