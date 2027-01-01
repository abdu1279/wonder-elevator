import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { soundFX } from './SoundFX';
import { saveManager } from '../state/saveManager';

/**
 * Unified button color system:
 * - coral: Primary CTA (Play)
 * - gold: Secondary CTA (Daily Challenge)
 * - navy: Supporting actions & icon buttons (Cream icons/labels on Navy)
 * Legacy aliases ('yellow' -> 'gold', 'blue' -> 'navy', 'grey' -> 'navy') keep overlays consistent.
 */
export type ButtonVariant = 'coral' | 'gold' | 'navy' | 'yellow' | 'blue' | 'grey';

const VARIANT_STYLE: Record<'coral' | 'gold' | 'navy', { texKey: string; textColor: string; strokeColor: string }> = {
  coral: { texKey: 'art_btn_brass_play', textColor: PALETTE.creamHex, strokeColor: '#5C1B14' },
  gold: { texKey: 'art_btn_chunky_daily', textColor: PALETTE.navyDeepHex, strokeColor: '' },
  navy: { texKey: 'ui_btn_blue_rect', textColor: PALETTE.creamHex, strokeColor: '#141E30' },
};

function normalizeVariant(v?: ButtonVariant): 'coral' | 'gold' | 'navy' {
  if (v === 'coral') return 'coral';
  if (v === 'gold' || v === 'yellow') return 'gold';
  return 'navy';
}

export interface KenneyButtonOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  variant?: ButtonVariant;
  fontSize?: number;
  iconKey?: string;
  onClick: () => void;
}

export function createKenneyButton(
  scene: Phaser.Scene,
  opts: KenneyButtonOptions,
): Phaser.GameObjects.Container {
  const variant = normalizeVariant(opts.variant);
  const style = VARIANT_STYLE[variant];
  const isRtl = saveManager.get().settings.language === 'ar';

  const container = scene.add.container(opts.x, opts.y);

  // Pre-colored 3D button art (works identically in WebGL and Canvas 2D!)
  const bg = scene.add.image(0, 0, style.texKey);
  bg.setDisplaySize(opts.width, opts.height);
  container.add(bg);

  const fontSize = opts.fontSize ?? Math.round(opts.height * 0.36);
  const hasIcon = Boolean(opts.iconKey);
  const textOffsetX = hasIcon ? (isRtl ? -26 : 26) : 0;

  const label = scene.add
    .text(textOffsetX, -5, opts.label, {
      fontFamily: variant === 'coral' ? '"Lalezar", "Baloo Bhaijaan 2", sans-serif' : '"Baloo Bhaijaan 2", sans-serif',
      fontSize: `${fontSize}px`,
      fontStyle: '800',
      color: style.textColor,
      stroke: style.strokeColor || undefined,
      strokeThickness: style.strokeColor ? 6 : 0,
      align: 'center',
      rtl: isRtl,
    })
    .setOrigin(0.5);
  container.add(label);

  if (opts.iconKey) {
    const iconX = isRtl ? opts.width * 0.31 : -opts.width * 0.31;
    const icon = scene.add.image(iconX, -4, opts.iconKey);
    const iconSize = Math.min(opts.height * 0.46, 60);
    icon.setDisplaySize(iconSize, iconSize);
    container.add(icon);
  }

  container.setSize(opts.width, opts.height);
  container.setInteractive({ useHandCursor: true });

  container.on('pointerover', () => {
    if (saveManager.get().settings.reducedMotion) return;
    scene.tweens.add({
      targets: container,
      scaleX: 1.03,
      scaleY: 1.03,
      duration: 90,
      ease: 'Quad.easeOut',
    });
  });

  container.on('pointerout', () => {
    scene.tweens.add({
      targets: container,
      scaleX: 1,
      scaleY: 1,
      duration: 90,
      ease: 'Quad.easeOut',
    });
  });

  container.on('pointerdown', () => {
    soundFX.click();
    scene.tweens.add({
      targets: container,
      scaleX: 0.94,
      scaleY: 0.94,
      duration: 70,
      yoyo: true,
      ease: 'Quad.easeInOut',
      onComplete: () => opts.onClick(),
    });
  });

  return container;
}

export function createRoundIconButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  size: number,
  variant: ButtonVariant,
  symbolOrIconKey: string,
  onClick: () => void,
  options?: { isImageKey?: boolean; caption?: string },
): Phaser.GameObjects.Container {
  const norm = normalizeVariant(variant);
  const style = VARIANT_STYLE[norm];
  const isRtl = saveManager.get().settings.language === 'ar';

  const container = scene.add.container(x, y);

  const shadow = scene.add.image(0, 7, 'ui_btn_grey_round_gloss');
  shadow.setDisplaySize(size, size);
  shadow.setTint(0x0b1220);
  shadow.setAlpha(0.4);
  container.add(shadow);

  const bg = scene.add.image(0, 0, 'art_btn_chunky_icon');
  bg.setDisplaySize(size, size);
  container.add(bg);

  if (options?.isImageKey) {
    const icon = scene.add.image(0, -3, symbolOrIconKey);
    const iconSize = Math.round(size * 0.52);
    icon.setDisplaySize(iconSize, iconSize);
    container.add(icon);
  } else {
    const txt = scene.add
      .text(0, -3, symbolOrIconKey, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: `${Math.round(size * 0.42)}px`,
        fontStyle: '800',
        color: style.textColor,
      })
      .setOrigin(0.5);
    container.add(txt);
  }

  if (options?.caption) {
    const cap = scene.add
      .text(0, size * 0.5 + 24, options.caption, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '26px',
        fontStyle: '700',
        color: PALETTE.creamHex,
        stroke: PALETTE.navyDeepHex,
        strokeThickness: 6,
        rtl: isRtl,
      })
      .setOrigin(0.5);
    container.add(cap);
  }

  container.setSize(size, size);
  container.setInteractive({ useHandCursor: true });

  container.on('pointerover', () => {
    if (saveManager.get().settings.reducedMotion) return;
    scene.tweens.add({
      targets: container,
      scaleX: 1.06,
      scaleY: 1.06,
      duration: 90,
      ease: 'Quad.easeOut',
    });
  });

  container.on('pointerout', () => {
    scene.tweens.add({
      targets: container,
      scaleX: 1,
      scaleY: 1,
      duration: 90,
      ease: 'Quad.easeOut',
    });
  });

  container.on('pointerdown', () => {
    soundFX.click();
    scene.tweens.add({
      targets: container,
      scaleX: 0.9,
      scaleY: 0.9,
      duration: 70,
      yoyo: true,
      onComplete: () => onClick(),
    });
  });

  return container;
}

export function createModalCard(
  scene: Phaser.Scene,
  width: number,
  height: number,
  title: string,
): {
  backdrop: Phaser.GameObjects.Rectangle;
  panel: Phaser.GameObjects.Container;
} {
  const backdrop = scene.add
    .rectangle(540, 960, 1080, 1920, PALETTE.navyDeep, 0.76)
    .setScrollFactor(0)
    .setInteractive();

  const panel = scene.add.container(540, 960).setScrollFactor(0);

  const shadow = scene.add.graphics();
  shadow.fillStyle(0x0b1220, 0.45);
  shadow.fillRoundedRect(-width / 2 + 8, -height / 2 + 12, width, height, 34);
  panel.add(shadow);

  const card = scene.add.graphics();
  card.fillStyle(PALETTE.cream, 1);
  card.fillRoundedRect(-width / 2, -height / 2, width, height, 32);
  card.lineStyle(8, PALETTE.navy, 1);
  card.strokeRoundedRect(-width / 2, -height / 2, width, height, 32);
  card.lineStyle(4, PALETTE.gold, 0.85);
  card.strokeRoundedRect(-width / 2 + 12, -height / 2 + 12, width - 24, height - 24, 24);
  panel.add(card);

  const ribbon = scene.add.graphics();
  ribbon.fillStyle(PALETTE.navy, 1);
  ribbon.fillRoundedRect(-width * 0.38, -height / 2 - 36, width * 0.76, 84, 24);
  ribbon.lineStyle(4, PALETTE.gold, 1);
  ribbon.strokeRoundedRect(-width * 0.38, -height / 2 - 36, width * 0.76, 84, 24);
  panel.add(ribbon);

  const titleText = scene.add
    .text(0, -height / 2 + 6, title, {
      fontFamily: '"Baloo Bhaijaan 2", sans-serif',
      fontSize: '44px',
      fontStyle: '800',
      color: PALETTE.creamHex,
      rtl: saveManager.get().settings.language === 'ar',
    })
    .setOrigin(0.5);
  panel.add(titleText);

  if (!saveManager.get().settings.reducedMotion) {
    panel.setScale(0.86);
    panel.setAlpha(0);
    scene.tweens.add({
      targets: panel,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      duration: 210,
      ease: 'Back.easeOut',
    });
  }

  return { backdrop, panel };
}
