import Phaser from 'phaser';
import {
  ACHIEVEMENTS,
  ELEVATOR_SKINS,
  PALETTE,
  PASSENGER_ORDER,
  PASSENGER_VISUALS,
  type ElevatorSkinDef,
} from '../config/gameConfig';
import { charTextureKey } from './AssetLoader';
import { createKenneyButton, createModalCard } from './UIComponents';
import { soundFX } from './SoundFX';
import { saveManager } from '../state/saveManager';
import { formatNumber, t } from '../i18n/translations';

export function openShopOverlay(
  scene: Phaser.Scene,
  callbacks: { onClose: () => void; onSkinChanged?: () => void },
): void {
  const lang = saveManager.get().settings.language;
  const isRtl = lang === 'ar';

  const { backdrop, panel } = createModalCard(scene, 960, 1460, t('shopPreviewTitle', lang));
  backdrop.setDepth(200);
  panel.setDepth(201);

  const destroy = () => {
    backdrop.destroy();
    panel.destroy();
    callbacks.onClose();
  };

  const contentLayer = scene.add.container(0, 0);
  panel.add(contentLayer);

  const renderContent = () => {
    contentLayer.removeAll(true);
    const save = saveManager.get();

    // Coin balance header pill
    const balBg = scene.add.graphics();
    balBg.fillStyle(PALETTE.navy, 1);
    balBg.fillRoundedRect(-220, -618, 440, 68, 22);
    balBg.lineStyle(4, PALETTE.gold, 1);
    balBg.strokeRoundedRect(-220, -618, 440, 68, 22);
    const balText = scene.add
      .text(0, -584, `🪙 ${t('yourCoins', lang)}: ${formatNumber(save.coins)}`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '38px',
        color: '#FFE68F',
        rtl: isRtl,
      })
      .setOrigin(0.5);
    contentLayer.add([balBg, balText]);

    // 2 columns x 4 rows for all 8 elevator skins
    const cardW = 420;
    const cardH = 248;
    const colGap = 28;
    const rowGap = 22;
    const startY = -402;

    ELEVATOR_SKINS.forEach((skin: ElevatorSkinDef, idx: number) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = (col === 0 ? -1 : 1) * (cardW / 2 + colGap / 2);
      const cy = startY + row * (cardH + rowGap);

      const owned = save.unlockedSkins.includes(skin.id);
      const equipped = save.equippedSkin === skin.id;
      const canAfford = save.coins >= skin.price;

      const card = scene.add.container(cx, cy);
      const bg = scene.add.graphics();
      bg.fillStyle(equipped ? 0xfff8dc : 0xf5e8cc, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
      bg.lineStyle(equipped ? 6 : 4, equipped ? PALETTE.teal : PALETTE.navy, 1);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);

      // Mini elevator cab swatch preview
      const previewX = isRtl ? cardW / 2 - 66 : -cardW / 2 + 66;
      bg.fillStyle(skin.wallColor, 1);
      bg.fillRoundedRect(previewX - 42, -74, 84, 114, 10);
      bg.fillStyle(skin.panelColor, 1);
      bg.fillRect(previewX - 36, -64, 72, 64);
      bg.fillStyle(skin.wainscotColor, 1);
      bg.fillRect(previewX - 36, -4, 72, 34);
      bg.fillStyle(skin.carpetColor, 1);
      bg.fillRect(previewX - 36, 26, 72, 10);
      bg.lineStyle(4, skin.frameColor, 1);
      bg.strokeRoundedRect(previewX - 42, -74, 84, 114, 10);
      bg.lineStyle(2.5, skin.trimColor, 1);
      bg.strokeRoundedRect(previewX - 38, -70, 76, 106, 8);

      const iconText = scene.add
        .text(previewX, -20, skin.icon, { fontSize: '36px' })
        .setOrigin(0.5);

      const textX = isRtl ? -50 : 50;
      const nameText = scene.add
        .text(textX, -58, isRtl ? skin.nameAr : skin.nameEn, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '34px',
          color: PALETTE.navyDeepHex,
          rtl: isRtl,
        })
        .setOrigin(0.5);

      const statusStr = equipped
        ? t('equipped', lang)
        : owned
          ? t('equip', lang)
          : `🪙 ${formatNumber(skin.price)}`;

      // Action button inside card
      const btnW = 240;
      const btnH = 66;
      const btnY = 48;
      const btnContainer = scene.add.container(textX, btnY);
      const btnGfx = scene.add.graphics();
      const btnFill = equipped
        ? PALETTE.teal
        : owned
          ? PALETTE.navy
          : canAfford
            ? PALETTE.coral
            : 0x8b95a5;
      btnGfx.fillStyle(btnFill, 1);
      btnGfx.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
      btnGfx.lineStyle(3.5, equipped || owned ? PALETTE.gold : PALETTE.navyDeep, 1);
      btnGfx.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);

      const btnLabel = scene.add
        .text(0, -2, statusStr, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '28px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          rtl: isRtl,
        })
        .setOrigin(0.5);

      btnContainer.add([btnGfx, btnLabel]);
      btnContainer.setSize(btnW, btnH);
      btnContainer.setInteractive({ useHandCursor: true });

      btnContainer.on('pointerdown', () => {
        if (equipped) return;
        if (owned) {
          soundFX.click();
          saveManager.equipSkin(skin.id);
          callbacks.onSkinChanged?.();
          renderContent();
        } else if (canAfford) {
          const res = saveManager.buySkin(skin.id);
          if (res.ok) {
            soundFX.coinDelivered(3);
            callbacks.onSkinChanged?.();
            renderContent();
          }
        } else {
          soundFX.strikeAlarm(false);
          btnLabel.setText(t('notEnoughCoins', lang));
          scene.time.delayedCall(900, () => {
            if (btnLabel.active) btnLabel.setText(statusStr);
          });
        }
      });

      card.add([bg, iconText, nameText, btnContainer]);
      contentLayer.add(card);
    });
  };

  renderContent();

  const closeBtn = createKenneyButton(scene, {
    x: 0,
    y: 635,
    width: 360,
    height: 108,
    label: t('close', lang),
    variant: 'coral',
    fontSize: 38,
    onClick: destroy,
  });
  panel.add(closeBtn);
}

export function openAlbumOverlay(
  scene: Phaser.Scene,
  callbacks: { onClose: () => void },
): void {
  const lang = saveManager.get().settings.language;
  const isRtl = lang === 'ar';
  let page = 0;
  const pageSize = 4;
  const totalPages = Math.ceil(PASSENGER_ORDER.length / pageSize);

  const { backdrop, panel } = createModalCard(scene, 960, 1460, t('albumPreviewTitle', lang));
  backdrop.setDepth(200);
  panel.setDepth(201);

  const destroy = () => {
    backdrop.destroy();
    panel.destroy();
    callbacks.onClose();
  };

  const contentLayer = scene.add.container(0, 0);
  panel.add(contentLayer);

  const renderPage = () => {
    contentLayer.removeAll(true);
    const save = saveManager.get();

    // Discovered progress pill
    const headerTxt = scene.add
      .text(
        0,
        -590,
        `${t('unlockedCount', lang)}: ${save.seenPassengers.length} / ${PASSENGER_ORDER.length}`,
        {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '40px',
          color: PALETTE.tealHex,
          rtl: isRtl,
        },
      )
      .setOrigin(0.5);
    contentLayer.add(headerTxt);

    const slice = PASSENGER_ORDER.slice(page * pageSize, (page + 1) * pageSize);
    const cardW = 860;
    const cardH = 240;
    const startY = -418;
    const gap = 22;

    slice.forEach((pType, idx) => {
      const def = PASSENGER_VISUALS[pType];
      const unlocked = save.seenPassengers.includes(pType);
      const cy = startY + idx * (cardH + gap);

      const card = scene.add.container(0, cy);
      const bg = scene.add.graphics();
      bg.fillStyle(unlocked ? 0xfff8e7 : 0xdbe0e8, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);
      bg.lineStyle(4.5, unlocked ? PALETTE.navy : 0x6c7a91, 1);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 24);

      const avatarX = isRtl ? cardW / 2 - 108 : -cardW / 2 + 108;
      bg.fillStyle(unlocked ? def.badgeColor : 0x3a475e, 0.28);
      bg.fillCircle(avatarX, 0, 78);
      bg.lineStyle(4, unlocked ? PALETTE.gold : 0x4b5b75, 1);
      bg.strokeCircle(avatarX, 0, 78);

      const sp = scene.add
        .sprite(avatarX, 66, charTextureKey(def.spriteId, unlocked ? 'cheer0' : 'idle'))
        .setOrigin(0.5, 1)
        .setScale(0.68 * Math.min(1.12, def.scale));

      if (unlocked) {
        sp.setTint(def.tint);
      } else {
        // Silhouette for locked passengers
        sp.setTint(0x151e30);
        sp.setAlpha(0.32);
      }

      const propTxt = scene.add
        .text(avatarX + (isRtl ? -54 : 54), -58, unlocked ? def.propBadge : '❓', {
          fontSize: '36px',
        })
        .setOrigin(0.5);

      const textX = isRtl ? -78 : 78;
      const nameStr = unlocked ? (isRtl ? def.nameAr : def.nameEn) : t('lockedPassenger', lang);
      const nameTxt = scene.add
        .text(textX, -66, nameStr, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '42px',
          color: unlocked ? PALETTE.navyDeepHex : '#4B5B75',
          rtl: isRtl,
        })
        .setOrigin(0.5);

      const bioStr = unlocked
        ? isRtl
          ? def.bioAr
          : def.bioEn
        : t('lockedPassengerHint', lang);
      const bioTxt = scene.add
        .text(textX, 4, bioStr, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '26px',
          fontStyle: '800',
          color: unlocked ? PALETTE.darkText : '#5E6C84',
          align: 'center',
          wordWrap: { width: 580 },
          rtl: isRtl,
        })
        .setOrigin(0.5);

      const ruleTxt = scene.add
        .text(textX, 74, unlocked ? (isRtl ? def.ruleAr : def.ruleEn) : '', {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '23px',
          fontStyle: '700',
          color: PALETTE.tealHex,
          align: 'center',
          wordWrap: { width: 580 },
          rtl: isRtl,
        })
        .setOrigin(0.5);

      card.add([bg, sp, propTxt, nameTxt, bioTxt, ruleTxt]);
      contentLayer.add(card);
    });

    // Pagination controls
    const prevBtn = createKenneyButton(scene, {
      x: -240,
      y: 525,
      width: 210,
      height: 82,
      label: t('pagePrev', lang),
      variant: 'navy',
      fontSize: 30,
      onClick: () => {
        page = (page - 1 + totalPages) % totalPages;
        renderPage();
      },
    });
    const pageLbl = scene.add
      .text(0, 525, `${page + 1} / ${totalPages}`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '38px',
        color: PALETTE.navyDeepHex,
      })
      .setOrigin(0.5);
    const nextBtn = createKenneyButton(scene, {
      x: 240,
      y: 525,
      width: 210,
      height: 82,
      label: t('pageNext', lang),
      variant: 'navy',
      fontSize: 30,
      onClick: () => {
        page = (page + 1) % totalPages;
        renderPage();
      },
    });
    contentLayer.add([prevBtn, pageLbl, nextBtn]);
  };

  renderPage();

  const closeBtn = createKenneyButton(scene, {
    x: 0,
    y: 635,
    width: 360,
    height: 108,
    label: t('close', lang),
    variant: 'coral',
    fontSize: 38,
    onClick: destroy,
  });
  panel.add(closeBtn);
}

export function openAchievementsOverlay(
  scene: Phaser.Scene,
  callbacks: { onClose: () => void },
): void {
  const lang = saveManager.get().settings.language;
  const isRtl = lang === 'ar';
  let page = 0;
  const pageSize = 5;
  const totalPages = Math.ceil(ACHIEVEMENTS.length / pageSize);

  // Refresh achievements before displaying
  saveManager.checkAchievements();

  const { backdrop, panel } = createModalCard(scene, 960, 1460, t('achievementsPreviewTitle', lang));
  backdrop.setDepth(200);
  panel.setDepth(201);

  const destroy = () => {
    backdrop.destroy();
    panel.destroy();
    callbacks.onClose();
  };

  const contentLayer = scene.add.container(0, 0);
  panel.add(contentLayer);

  const renderPage = () => {
    contentLayer.removeAll(true);
    const save = saveManager.get();

    const headerTxt = scene.add
      .text(
        0,
        -590,
        `🏆 ${t('unlockedCount', lang)}: ${save.unlockedAchievements.length} / ${ACHIEVEMENTS.length}`,
        {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '40px',
          color: PALETTE.tealHex,
          rtl: isRtl,
        },
      )
      .setOrigin(0.5);
    contentLayer.add(headerTxt);

    const slice = ACHIEVEMENTS.slice(page * pageSize, (page + 1) * pageSize);
    const cardW = 860;
    const cardH = 192;
    const startY = -444;
    const gap = 18;

    slice.forEach((ach, idx) => {
      const prog = saveManager.getAchievementProgress(ach.id);
      const cy = startY + idx * (cardH + gap);

      const card = scene.add.container(0, cy);
      const bg = scene.add.graphics();
      bg.fillStyle(prog.unlocked ? 0xfff6d6 : 0xe5e9f0, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);
      bg.lineStyle(4.5, prog.unlocked ? PALETTE.gold : PALETTE.navy, 1);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);

      const iconX = isRtl ? cardW / 2 - 74 : -cardW / 2 + 74;
      bg.fillStyle(prog.unlocked ? PALETTE.teal : 0x6c7a91, 1);
      bg.fillCircle(iconX, 0, 50);
      bg.lineStyle(3.5, PALETTE.gold, 1);
      bg.strokeCircle(iconX, 0, 50);

      const iconTxt = scene.add
        .text(iconX, 0, prog.unlocked ? ach.icon : '🔒', { fontSize: '42px' })
        .setOrigin(0.5);

      const textX = isRtl ? -56 : 56;
      const titleTxt = scene.add
        .text(textX, -48, isRtl ? ach.nameAr : ach.nameEn, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '36px',
          color: PALETTE.navyDeepHex,
          rtl: isRtl,
        })
        .setOrigin(0.5);

      const descTxt = scene.add
        .text(textX, -4, isRtl ? ach.descAr : ach.descEn, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '25px',
          fontStyle: '700',
          color: PALETTE.darkText,
          rtl: isRtl,
        })
        .setOrigin(0.5);

      // Progress bar
      const barW = 460;
      const barH = 22;
      const barY = 48;
      const ratio = Math.max(0, Math.min(1, prog.current / prog.target));
      bg.fillStyle(PALETTE.navyDeep, 0.85);
      bg.fillRoundedRect(textX - barW / 2, barY - barH / 2, barW, barH, 10);
      if (ratio > 0) {
        bg.fillStyle(prog.unlocked ? PALETTE.teal : PALETTE.gold, 1);
        bg.fillRoundedRect(
          textX - barW / 2 + 3,
          barY - barH / 2 + 3,
          Math.max(12, (barW - 6) * ratio),
          barH - 6,
          8,
        );
      }

      const progStr = prog.unlocked
        ? t('completed', lang)
        : `${formatNumber(prog.current)} / ${formatNumber(prog.target)}`;
      const progTxt = scene.add
        .text(textX, barY, progStr, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '20px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          stroke: '#101829',
          strokeThickness: 4,
          rtl: isRtl,
        })
        .setOrigin(0.5);

      card.add([bg, iconTxt, titleTxt, descTxt, progTxt]);
      contentLayer.add(card);
    });

    const prevBtn = createKenneyButton(scene, {
      x: -240,
      y: 525,
      width: 210,
      height: 82,
      label: t('pagePrev', lang),
      variant: 'navy',
      fontSize: 30,
      onClick: () => {
        page = (page - 1 + totalPages) % totalPages;
        renderPage();
      },
    });
    const pageLbl = scene.add
      .text(0, 525, `${page + 1} / ${totalPages}`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '38px',
        color: PALETTE.navyDeepHex,
      })
      .setOrigin(0.5);
    const nextBtn = createKenneyButton(scene, {
      x: 240,
      y: 525,
      width: 210,
      height: 82,
      label: t('pageNext', lang),
      variant: 'navy',
      fontSize: 30,
      onClick: () => {
        page = (page + 1) % totalPages;
        renderPage();
      },
    });
    contentLayer.add([prevBtn, pageLbl, nextBtn]);
  };

  renderPage();

  const closeBtn = createKenneyButton(scene, {
    x: 0,
    y: 635,
    width: 360,
    height: 108,
    label: t('close', lang),
    variant: 'coral',
    fontSize: 38,
    onClick: destroy,
  });
  panel.add(closeBtn);
}
