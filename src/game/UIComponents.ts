import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { soundFX } from './SoundFX';
import { saveManager } from '../state/saveManager';

export type ButtonVariant = 'yellow' | 'blue' | 'grey';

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
  const variant = opts.variant ?? 'yellow';
  const texKey =
    variant === 'yellow'
      ? 'ui_btn_yellow_rect'
      : variant === 'blue'
        ? 'ui_btn_blue_rect'
        : 'ui_btn_grey_rect';

  const container = scene.add.container(opts.x, opts.y);

  const bg = scene.add.image(0, 0, texKey);
  bg.setDisplaySize(opts.width, opts.height);
  container.add(bg);

  const textColor = variant === 'blue' ? PALETTE.creamHex : PALETTE.darkText;
  const fontSize = opts.fontSize ?? Math.round(opts.height * 0.34);

  const label = scene.add
    .text(opts.iconKey ? -18 : 0, -4, opts.label, {
      fontFamily: '"Baloo Bhaijaan 2", sans-serif',
      fontSize: `${fontSize}px`,
      fontStyle: '700',
      color: textColor,
      align: 'center',
      rtl: saveManager.get().settings.language === 'ar',
    })
    .setOrigin(0.5);
  container.add(label);

  if (opts.iconKey) {
    const icon = scene.add.image(opts.width * 0.34, -4, opts.iconKey);
    const iconH = Math.min(opts.height * 0.44, 52);
    icon.setScale(iconH / Math.max(1, icon.height));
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
  symbol: string,
  onClick: () => void,
): Phaser.GameObjects.Container {
  const texKey =
    variant === 'yellow'
      ? 'ui_btn_yellow_round'
      : variant === 'blue'
        ? 'ui_btn_blue_round'
        : 'ui_btn_grey_round';

  const container = scene.add.container(x, y);
  const bg = scene.add.image(0, 0, texKey);
  bg.setDisplaySize(size, size);
  container.add(bg);

  const txt = scene.add
    .text(0, -3, symbol, {
      fontFamily: '"Baloo Bhaijaan 2", sans-serif',
      fontSize: `${Math.round(size * 0.42)}px`,
      fontStyle: '800',
      color: variant === 'blue' ? PALETTE.creamHex : PALETTE.darkText,
    })
    .setOrigin(0.5);
  container.add(txt);

  container.setSize(size, size);
  container.setInteractive({ useHandCursor: true });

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
    .rectangle(540, 960, 1080, 1920, PALETTE.navyDeep, 0.72)
    .setInteractive();

  const panel = scene.add.container(540, 960);

  // Soft outer shadow
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x0b1220, 0.45);
  shadow.fillRoundedRect(-width / 2 + 8, -height / 2 + 12, width, height, 34);
  panel.add(shadow);

  // Cream card body with navy border and gold inner trim
  const card = scene.add.graphics();
  card.fillStyle(PALETTE.cream, 1);
  card.fillRoundedRect(-width / 2, -height / 2, width, height, 32);
  card.lineStyle(8, PALETTE.navy, 1);
  card.strokeRoundedRect(-width / 2, -height / 2, width, height, 32);
  card.lineStyle(4, PALETTE.gold, 0.85);
  card.strokeRoundedRect(-width / 2 + 12, -height / 2 + 12, width - 24, height - 24, 24);
  panel.add(card);

  // Header ribbon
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
