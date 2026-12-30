import Phaser from 'phaser';
import {
  ACHIEVEMENTS,
  ELEVATOR_SKINS,
  LEVELS,
  PALETTE,
  PASSENGER_ORDER,
  PASSENGER_VISUALS,
  getDailyMissionsForDate,
  getTodayDateKey,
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

export function openLevelsOverlay(
  scene: Phaser.Scene,
  callbacks: { onClose: () => void; onSelectLevel: (levelNumber: number) => void },
): void {
  const lang = saveManager.get().settings.language;
  const isRtl = lang === 'ar';
  const save = saveManager.get();
  let page = Math.floor((save.highestUnlockedLevel - 1) / 10);
  const pageSize = 10;
  const totalPages = Math.ceil(LEVELS.length / pageSize);

  const { backdrop, panel } = createModalCard(scene, 960, 1460, t('levelsTitle', lang));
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
    const curSave = saveManager.get();
    const totalStars = Object.values(curSave.levelStars).reduce((a, b) => a + b, 0);

    const headerTxt = scene.add
      .text(0, -590, `★ ${totalStars} / 90`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '44px',
        color: PALETTE.goldHex,
        stroke: PALETTE.navyDeepHex,
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    contentLayer.add(headerTxt);

    const slice = LEVELS.slice(page * pageSize, (page + 1) * pageSize);
    const cardW = 416;
    const cardH = 186;
    const colGap = 28;
    const rowGap = 18;
    const startY = -436;

    slice.forEach((lvl, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = (col === 0 ? -1 : 1) * (cardW / 2 + colGap / 2);
      const cy = startY + row * (cardH + rowGap);

      const unlocked = lvl.level <= curSave.highestUnlockedLevel;
      const stars = curSave.levelStars[lvl.level] ?? 0;

      const card = scene.add.container(cx, cy);
      const bg = scene.add.graphics();
      const fill = !unlocked ? 0xcfd6e0 : lvl.boss ? 0xffe4d6 : 0xfff8e2;
      const border = !unlocked ? 0x6c7a91 : lvl.boss ? PALETTE.coral : PALETTE.navy;
      bg.fillStyle(fill, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);
      bg.lineStyle(lvl.boss ? 5.5 : 4, border, 1);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);

      const bossIcon =
        lvl.boss === 'wedding_party'
          ? '💒'
          : lvl.boss === 'moving_day'
            ? '🛋️'
            : lvl.boss === 'runaway_sheep'
              ? '🐑'
              : '';

      const numStr = unlocked ? `${bossIcon ? `${bossIcon} ` : ''}${lvl.level}` : `🔒 ${lvl.level}`;
      const titleTxt = scene.add
        .text(0, -48, numStr, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '44px',
          color: unlocked ? PALETTE.navyDeepHex : '#5E6C84',
        })
        .setOrigin(0.5);

      const goalTxt = scene.add
        .text(
          0,
          4,
          lvl.boss
            ? isRtl
              ? lvl.nameAr
              : lvl.nameEn
            : `${t('goalDeliver', lang)} ${lvl.targetDeliveries}`,
          {
            fontFamily: '"Baloo Bhaijaan 2", sans-serif',
            fontSize: '24px',
            fontStyle: '800',
            color: lvl.boss ? PALETTE.coralHex : PALETTE.tealHex,
            rtl: isRtl,
          },
        )
        .setOrigin(0.5);

      const starsStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      const starsTxt = scene.add
        .text(0, 54, unlocked ? starsStr : '---', {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '36px',
          color: stars > 0 ? PALETTE.goldHex : '#8B95A5',
          stroke: '#1B2840',
          strokeThickness: 4,
        })
        .setOrigin(0.5);

      card.add([bg, titleTxt, goalTxt, starsTxt]);
      if (unlocked) {
        card.setSize(cardW, cardH);
        card.setInteractive({ useHandCursor: true });
        card.on('pointerdown', () => {
          soundFX.click();
          backdrop.destroy();
          panel.destroy();
          callbacks.onSelectLevel(lvl.level);
        });
      }
      contentLayer.add(card);
    });

    const prevBtn = createKenneyButton(scene, {
      x: -240,
      y: 530,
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
      .text(0, 530, `${page + 1} / ${totalPages}`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '38px',
        color: PALETTE.navyDeepHex,
      })
      .setOrigin(0.5);
    const nextBtn = createKenneyButton(scene, {
      x: 240,
      y: 530,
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

export function openDailyHubOverlay(
  scene: Phaser.Scene,
  callbacks: { onClose: () => void; onPlayDaily: () => void; onCoinsChanged?: () => void },
): void {
  const lang = saveManager.get().settings.language;
  const isRtl = lang === 'ar';
  const todayKey = getTodayDateKey();
  saveManager.ensureDailyFresh(todayKey);

  const { backdrop, panel } = createModalCard(scene, 960, 1460, t('dailyHubTitle', lang));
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
    const rewardAmt = saveManager.getDailyRewardAmount(todayKey);

    // 1. Daily Login Reward Card
    const rewBg = scene.add.graphics();
    rewBg.fillStyle(0xfff4cc, 1);
    rewBg.fillRoundedRect(-430, -580, 860, 210, 24);
    rewBg.lineStyle(5, PALETTE.gold, 1);
    rewBg.strokeRoundedRect(-430, -580, 860, 210, 24);

    const rewTitle = scene.add
      .text(
        0,
        -528,
        `🎁 ${t('dailyRewardTitle', lang)} — 🔥 ${t('streakDay', lang)} ${Math.max(1, save.dailyStreak + (save.dailyRewardClaimed ? 0 : 1))}`,
        {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '36px',
          color: PALETTE.navyDeepHex,
          rtl: isRtl,
        },
      )
      .setOrigin(0.5);

    const rewBtn = createKenneyButton(scene, {
      x: 0,
      y: -435,
      width: 420,
      height: 92,
      label: save.dailyRewardClaimed
        ? t('claimed', lang)
        : `${t('claim', lang)} (+${rewardAmt} 🪙)`,
      variant: save.dailyRewardClaimed ? 'grey' : 'coral',
      fontSize: 34,
      onClick: () => {
        if (save.dailyRewardClaimed) return;
        const res = saveManager.claimDailyReward(todayKey);
        if (res.ok) {
          soundFX.achievementFanfare();
          callbacks.onCoinsChanged?.();
          renderContent();
        }
      },
    });
    contentLayer.add([rewBg, rewTitle, rewBtn]);

    // 2. Three Offline Daily Missions
    const missions = getDailyMissionsForDate(todayKey);
    missions.forEach((m, idx) => {
      const cy = -215 + idx * 212;
      const cur = Math.min(m.target, save.dailyMetrics[m.metric] ?? 0);
      const done = cur >= m.target;
      const claimed = save.dailyMissionsClaimed.includes(m.id);

      const mBg = scene.add.graphics();
      mBg.fillStyle(claimed ? 0xe5efe9 : 0xfff9ea, 1);
      mBg.fillRoundedRect(-430, cy - 92, 860, 184, 22);
      mBg.lineStyle(4, done ? PALETTE.teal : PALETTE.navy, 1);
      mBg.strokeRoundedRect(-430, cy - 92, 860, 184, 22);

      const titleTxt = scene.add
        .text(isRtl ? 390 : -390, cy - 42, `${m.icon} ${isRtl ? m.titleAr : m.titleEn}`, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '34px',
          color: PALETTE.navyDeepHex,
          rtl: isRtl,
        })
        .setOrigin(isRtl ? 1 : 0, 0.5);

      // Progress bar
      const barW = 460;
      const barX = isRtl ? 390 - barW : -390;
      const ratio = Math.max(0, Math.min(1, cur / m.target));
      mBg.fillStyle(PALETTE.navyDeep, 0.85);
      mBg.fillRoundedRect(barX, cy + 16, barW, 26, 10);
      if (ratio > 0) {
        mBg.fillStyle(done ? PALETTE.teal : PALETTE.gold, 1);
        mBg.fillRoundedRect(barX + 3, cy + 19, Math.max(12, (barW - 6) * ratio), 20, 8);
      }

      const progTxt = scene.add
        .text(barX + barW / 2, cy + 29, `${cur} / ${m.target}`, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '20px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          stroke: '#101829',
          strokeThickness: 4,
        })
        .setOrigin(0.5);

      const btnX = isRtl ? -260 : 260;
      const mBtn = createKenneyButton(scene, {
        x: btnX,
        y: cy + 8,
        width: 260,
        height: 82,
        label: claimed
          ? t('claimed', lang)
          : done
            ? `${t('claim', lang)} +${m.reward}`
            : `🪙 +${m.reward}`,
        variant: claimed ? 'grey' : done ? 'coral' : 'navy',
        fontSize: 28,
        onClick: () => {
          if (!done || claimed) return;
          const res = saveManager.claimDailyMission(m.id, todayKey);
          if (res.ok) {
            soundFX.achievementFanfare();
            callbacks.onCoinsChanged?.();
            renderContent();
          }
        },
      });

      contentLayer.add([mBg, titleTxt, progTxt, mBtn]);
    });

    // 3. Play Daily Challenge Button
    const playDailyBtn = createKenneyButton(scene, {
      x: 0,
      y: 470,
      width: 620,
      height: 118,
      label: `⭐ ${t('playDailyRun', lang)}`,
      variant: 'gold',
      fontSize: 40,
      onClick: () => {
        backdrop.destroy();
        panel.destroy();
        callbacks.onPlayDaily();
      },
    });
    contentLayer.add(playDailyBtn);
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
