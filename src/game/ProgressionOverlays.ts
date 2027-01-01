import Phaser from 'phaser';
import {
  ACHIEVEMENTS,
  ELEVATOR_SKINS,
  LEVELS,
  PALETTE,
  PASSENGER_ORDER,
  PASSENGER_UNLOCK_SCORES,
  PASSENGER_VISUALS,
  getDailyMissionsForDate,
  getTodayDateKey,
  type ElevatorSkinDef,
} from '../config/gameConfig';
import { passengerV2TextureKey } from './AssetLoader';
import { createKenneyButton, createModalCard } from './UIComponents';
import { soundFX } from './SoundFX';
import { saveManager } from '../state/saveManager';
import { formatNumber, t } from '../i18n/translations';

const SKIN_ICON_KEYS: Record<string, string> = {
  classic_brass: 'icon_bell',
  royal_velvet: 'icon_crown',
  bamboo_garden: 'icon_sparkle',
  ocean_sub: 'icon_shield',
  neon_arcade: 'icon_bolt',
  cosmic_chrome: 'icon_gem',
  haunted_manor: 'icon_key',
  golden_penthouse: 'icon_vip_badge',
};

const ACHIEVEMENT_ICON_KEYS: Record<string, string> = {
  first_delivery: 'icon_bell',
  deliver_10: 'icon_level_up',
  deliver_50: 'icon_medal',
  deliver_150: 'icon_trophy',
  score_200: 'icon_coin',
  score_500: 'icon_gem',
  combo_3: 'icon_bolt',
  combo_5: 'icon_flame',
  unlock_first_floor: 'icon_star',
  unlock_all_floors: 'icon_sparkle',
  buy_first_skin: 'icon_shopping_cart',
  own_4_skins: 'icon_chest',
  meet_4_passengers: 'icon_users',
  complete_album: 'icon_crown',
  daily_player: 'icon_clock',
};

export function openShopOverlay(
  scene: Phaser.Scene,
  callbacks: { onClose: () => void; onSkinChanged?: () => void },
): void {
  const lang = saveManager.get().settings.language;
  const isRtl = lang === 'ar';
  let filter: 'all' | 'owned' | 'locked' = 'all';
  let toastText = '';

  const { backdrop, panel } = createModalCard(scene, 960, 1480, t('shopPreviewTitle', lang));
  backdrop.setDepth(200);
  panel.setDepth(201);

  // Glossy Karja shopping cart emblem inside modal title banner
  const titleCart = scene.add
    .image(isRtl ? 260 : -260, -740, 'icon_shopping_cart')
    .setDisplaySize(54, 54);
  panel.add(titleCart);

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

    // Top bar: Coin Balance Pill + Owned Counter Pill
    const topBarY = -592;
    const balX = isRtl ? 150 : -150;
    const ownX = isRtl ? -230 : 230;

    const topGfx = scene.add.graphics();
    // Coin balance pill
    topGfx.fillStyle(PALETTE.navyDeep, 1);
    topGfx.fillRoundedRect(balX - 210, topBarY - 34, 420, 68, 22);
    topGfx.lineStyle(4, PALETTE.gold, 1);
    topGfx.strokeRoundedRect(balX - 210, topBarY - 34, 420, 68, 22);
    // Owned counter pill
    topGfx.fillStyle(PALETTE.teal, 1);
    topGfx.fillRoundedRect(ownX - 138, topBarY - 34, 276, 68, 22);
    topGfx.lineStyle(4, PALETTE.gold, 1);
    topGfx.strokeRoundedRect(ownX - 138, topBarY - 34, 276, 68, 22);
    contentLayer.add(topGfx);

    const coinImg = scene.add
      .image(balX + (isRtl ? 164 : -164), topBarY, 'icon_coin')
      .setDisplaySize(48, 48);
    const balText = scene.add
      .text(balX + (isRtl ? -22 : 22), topBarY - 1, `${t('yourCoins', lang)}: ${formatNumber(save.coins)}`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '34px',
        color: '#FFE68F',
        rtl: isRtl,
      })
      .setOrigin(0.5);

    const chestImg = scene.add
      .image(ownX + (isRtl ? 94 : -94), topBarY, 'icon_chest')
      .setDisplaySize(46, 46);
    const ownText = scene.add
      .text(ownX + (isRtl ? -22 : 22), topBarY - 1, `${save.unlockedSkins.length} / ${ELEVATOR_SKINS.length}`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '34px',
        color: PALETTE.creamHex,
      })
      .setOrigin(0.5);

    contentLayer.add([coinImg, balText, chestImg, ownText]);

    // Category filter tabs (All / Owned / Locked) with Game Icons FREE
    const tabs: { id: 'all' | 'owned' | 'locked'; label: string; iconKey: string }[] = [
      { id: 'all', label: t('filterAll', lang), iconKey: 'icon_sparkle' },
      { id: 'owned', label: t('filterOwned', lang), iconKey: 'icon_check' },
      { id: 'locked', label: t('filterLocked', lang), iconKey: 'icon_lock' },
    ];
    const orderedTabs = isRtl ? [...tabs].reverse() : tabs;
    const tabY = -512;
    const tabW = 264;
    const tabH = 54;
    orderedTabs.forEach((tb, idx) => {
      const tx = (idx - 1) * 284;
      const active = filter === tb.id;
      const tc = scene.add.container(tx, tabY);
      const tbg = scene.add.graphics();
      tbg.fillStyle(active ? PALETTE.coral : PALETTE.navy, 1);
      tbg.fillRoundedRect(-tabW / 2, -tabH / 2, tabW, tabH, 16);
      tbg.lineStyle(3.5, active ? PALETTE.gold : 0x4b5b75, 1);
      tbg.strokeRoundedRect(-tabW / 2, -tabH / 2, tabW, tabH, 16);
      const tic = scene.add
        .image(isRtl ? 86 : -86, 0, tb.iconKey)
        .setDisplaySize(34, 34);
      const tlbl = scene.add
        .text(isRtl ? -16 : 16, -1, tb.label, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '26px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          rtl: isRtl,
        })
        .setOrigin(0.5);
      tc.add([tbg, tic, tlbl]);
      tc.setSize(tabW, tabH);
      tc.setInteractive({ useHandCursor: true });
      tc.on('pointerdown', () => {
        soundFX.click();
        filter = tb.id;
        toastText = '';
        renderContent();
      });
      contentLayer.add(tc);
    });

    // Confirmation banner when a skin is purchased or equipped
    if (toastText) {
      const toastBg = scene.add.graphics();
      toastBg.fillStyle(PALETTE.teal, 1);
      toastBg.fillRoundedRect(-380, -474, 760, 44, 14);
      toastBg.lineStyle(3, PALETTE.gold, 1);
      toastBg.strokeRoundedRect(-380, -474, 760, 44, 14);
      const toastIc = scene.add.image(isRtl ? 344 : -344, -452, 'icon_verified').setDisplaySize(32, 32);
      const toastLbl = scene.add
        .text(0, -453, toastText, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '24px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          rtl: isRtl,
        })
        .setOrigin(0.5);
      contentLayer.add([toastBg, toastIc, toastLbl]);
    }

    const visibleSkins = ELEVATOR_SKINS.filter((skin) => {
      const owned = save.unlockedSkins.includes(skin.id);
      if (filter === 'owned') return owned;
      if (filter === 'locked') return !owned;
      return true;
    });

    // 2 columns x 4 rows for up to 8 elevator skins
    const cardW = 424;
    const cardH = 224;
    const colGap = 24;
    const rowGap = 18;
    const startY = -318;

    visibleSkins.forEach((skin: ElevatorSkinDef, idx: number) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = (col === 0 ? -1 : 1) * (cardW / 2 + colGap / 2);
      const cy = startY + row * (cardH + rowGap);

      const owned = save.unlockedSkins.includes(skin.id);
      const equipped = save.equippedSkin === skin.id;
      const canAfford = save.coins >= skin.price;

      const card = scene.add.container(cx, cy);
      const bg = scene.add.graphics();
      // Drop shadow
      bg.fillStyle(0x101829, 0.22);
      bg.fillRoundedRect(-cardW / 2 + 4, -cardH / 2 + 6, cardW, cardH, 22);
      // Card body
      bg.fillStyle(equipped ? 0xfff7d6 : owned ? 0xfffaf0 : 0xe9edf3, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
      bg.lineStyle(equipped ? 6 : 4, equipped ? PALETTE.teal : owned ? PALETTE.gold : PALETTE.navy, 1);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);

      // Mini elevator cab swatch preview with glass sheen
      const previewX = isRtl ? cardW / 2 - 68 : -cardW / 2 + 68;
      bg.fillStyle(skin.wallColor, 1);
      bg.fillRoundedRect(previewX - 44, -76, 88, 122, 12);
      bg.fillStyle(skin.panelColor, 1);
      bg.fillRect(previewX - 38, -66, 76, 68);
      bg.fillStyle(skin.wainscotColor, 1);
      bg.fillRect(previewX - 38, -2, 76, 36);
      bg.fillStyle(skin.carpetColor, 1);
      bg.fillRect(previewX - 38, 30, 76, 10);
      bg.lineStyle(4.5, skin.frameColor, 1);
      bg.strokeRoundedRect(previewX - 44, -76, 88, 122, 12);
      bg.lineStyle(2.5, skin.trimColor, 1);
      bg.strokeRoundedRect(previewX - 40, -72, 80, 114, 9);

      const skinIconKey = SKIN_ICON_KEYS[skin.id] ?? 'icon_sparkle';
      const skinIcon = scene.add
        .image(previewX, -22, skinIconKey)
        .setDisplaySize(50, 50);

      // Corner lock / check badge on cab preview
      const stateBadge = scene.add
        .image(
          previewX + (isRtl ? -36 : 36),
          -68,
          equipped ? 'icon_verified' : owned ? 'icon_check' : 'icon_lock',
        )
        .setDisplaySize(34, 34);

      const textX = isRtl ? -54 : 54;
      const nameText = scene.add
        .text(textX, -54, isRtl ? skin.nameAr : skin.nameEn, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '33px',
          color: PALETTE.navyDeepHex,
          rtl: isRtl,
        })
        .setOrigin(0.5);

      const statusStr = equipped
        ? t('equipped', lang).replace(/\s*✓\s*/g, '').trim()
        : owned
          ? t('equip', lang)
          : formatNumber(skin.price);

      // Chunky 3D action button inside card with Game Icons FREE icon
      const btnW = 244;
      const btnH = 66;
      const btnY = 44;
      const btnContainer = scene.add.container(textX, btnY);
      const btnGfx = scene.add.graphics();
      const btnFill = equipped
        ? PALETTE.teal
        : owned
          ? PALETTE.navy
          : canAfford
            ? PALETTE.coral
            : 0x7b8799;
      btnGfx.fillStyle(0x101829, 0.3);
      btnGfx.fillRoundedRect(-btnW / 2, -btnH / 2 + 5, btnW, btnH, 16);
      btnGfx.fillStyle(btnFill, 1);
      btnGfx.fillRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);
      btnGfx.lineStyle(3.5, equipped || owned || canAfford ? PALETTE.gold : PALETTE.navyDeep, 1);
      btnGfx.strokeRoundedRect(-btnW / 2, -btnH / 2, btnW, btnH, 16);

      const btnIconKey = equipped
        ? 'icon_check'
        : owned
          ? 'icon_key'
          : canAfford
            ? 'icon_coin'
            : 'icon_lock';
      const btnIcon = scene.add
        .image(isRtl ? 84 : -84, -1, btnIconKey)
        .setDisplaySize(34, 34);

      const btnLabel = scene.add
        .text(isRtl ? -18 : 18, -2, statusStr, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '28px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          rtl: isRtl,
        })
        .setOrigin(0.5);

      btnContainer.add([btnGfx, btnIcon, btnLabel]);
      btnContainer.setSize(btnW, btnH);
      btnContainer.setInteractive({ useHandCursor: true });

      btnContainer.on('pointerdown', () => {
        if (equipped) return;
        const skinName = isRtl ? skin.nameAr : skin.nameEn;
        if (owned) {
          soundFX.click();
          saveManager.equipSkin(skin.id);
          toastText = `${t('skinEquippedMsg', lang)} ${skinName}`;
          renderContent();
        } else if (canAfford) {
          const res = saveManager.buySkin(skin.id);
          if (res.ok) {
            soundFX.achievementFanfare();
            toastText = `${t('skinPurchasedMsg', lang)} ${skinName}`;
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

      card.add([bg, skinIcon, stateBadge, nameText, btnContainer]);
      contentLayer.add(card);
    });
  };

  renderContent();

  const closeBtn = createKenneyButton(scene, {
    x: 0,
    y: 650,
    width: 360,
    height: 104,
    label: t('close', lang),
    variant: 'coral',
    fontSize: 38,
    onClick: () => {
      callbacks.onSkinChanged?.();
      destroy();
    },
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
        .sprite(avatarX, 66, passengerV2TextureKey(pType, unlocked ? 'happy' : 'idle'))
        .setOrigin(0.5, 1)
        .setScale(pType === 'giant' ? 0.44 : 0.48);

      if (!unlocked) {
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

      const unlockReq = PASSENGER_UNLOCK_SCORES[pType] ?? 0;
      const bioStr = unlocked
        ? isRtl
          ? def.bioAr
          : def.bioEn
        : isRtl
          ? `🔒 يُفتح عند ${formatNumber(unlockReq)} نقطة إجمالية`
          : `🔒 Unlocks at ${formatNumber(unlockReq)} lifetime pts`;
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

  const { backdrop, panel } = createModalCard(scene, 960, 1480, t('achievementsPreviewTitle', lang));
  backdrop.setDepth(200);
  panel.setDepth(201);

  const titleTrophy = scene.add
    .image(isRtl ? 260 : -260, -740, 'icon_trophy')
    .setDisplaySize(54, 54);
  panel.add(titleTrophy);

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
    const unlockedTotal = save.unlockedAchievements.length;

    // Overall progress banner with trophy icon & completion bar
    const hdrBg = scene.add.graphics();
    hdrBg.fillStyle(PALETTE.navyDeep, 1);
    hdrBg.fillRoundedRect(-430, -622, 860, 82, 22);
    hdrBg.lineStyle(4, PALETTE.gold, 1);
    hdrBg.strokeRoundedRect(-430, -622, 860, 82, 22);

    const overallRatio = unlockedTotal / ACHIEVEMENTS.length;
    const oBarW = 380;
    const oBarX = isRtl ? -388 : 8;
    hdrBg.fillStyle(0x162238, 1);
    hdrBg.fillRoundedRect(oBarX, -594, oBarW, 26, 10);
    if (overallRatio > 0) {
      hdrBg.fillStyle(PALETTE.teal, 1);
      hdrBg.fillRoundedRect(oBarX + 3, -591, Math.max(14, (oBarW - 6) * overallRatio), 20, 8);
    }
    contentLayer.add(hdrBg);

    const hdrTrophy = scene.add
      .image(isRtl ? 386 : -386, -581, 'icon_trophy')
      .setDisplaySize(50, 50);
    const headerTxt = scene.add
      .text(
        isRtl ? 196 : -196,
        -581,
        `${t('unlockedCount', lang)}: ${unlockedTotal} / ${ACHIEVEMENTS.length}`,
        {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '34px',
          color: '#FFE68F',
          rtl: isRtl,
        },
      )
      .setOrigin(0.5);
    contentLayer.add([hdrTrophy, headerTxt]);

    const slice = ACHIEVEMENTS.slice(page * pageSize, (page + 1) * pageSize);
    const cardW = 864;
    const cardH = 188;
    const startY = -434;
    const gap = 16;

    slice.forEach((ach, idx) => {
      const prog = saveManager.getAchievementProgress(ach.id);
      const cy = startY + idx * (cardH + gap);

      const card = scene.add.container(0, cy);
      const bg = scene.add.graphics();
      bg.fillStyle(0x101829, 0.2);
      bg.fillRoundedRect(-cardW / 2 + 4, -cardH / 2 + 6, cardW, cardH, 22);
      bg.fillStyle(prog.unlocked ? 0xfff7d6 : 0xe8edf4, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);
      bg.lineStyle(prog.unlocked ? 5 : 4, prog.unlocked ? PALETTE.gold : PALETTE.navy, 1);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 22);

      // Dedicated glossy Karja icon inside circular medallion
      const iconX = isRtl ? cardW / 2 - 78 : -cardW / 2 + 78;
      bg.fillStyle(prog.unlocked ? PALETTE.teal : 0x4b5b75, 1);
      bg.fillCircle(iconX, 0, 54);
      bg.lineStyle(4, prog.unlocked ? PALETTE.gold : 0x8b95a5, 1);
      bg.strokeCircle(iconX, 0, 54);

      const achIconKey = ACHIEVEMENT_ICON_KEYS[ach.id] ?? 'icon_trophy';
      const achImg = scene.add
        .image(iconX, 0, achIconKey)
        .setDisplaySize(68, 68);
      if (!prog.unlocked) {
        achImg.setAlpha(0.42);
      }

      // Clear corner state badge (Verified check vs Lock)
      const statusBadge = scene.add
        .image(
          iconX + (isRtl ? -40 : 40),
          -40,
          prog.unlocked ? 'icon_verified' : 'icon_lock',
        )
        .setDisplaySize(38, 38);

      const textX = isRtl ? -56 : 56;
      const titleTxt = scene.add
        .text(textX, -48, isRtl ? ach.nameAr : ach.nameEn, {
          fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
          fontSize: '36px',
          color: prog.unlocked ? PALETTE.navyDeepHex : '#4B5B75',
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
      const barW = 500;
      const barH = 26;
      const barY = 48;
      const ratio = Math.max(0, Math.min(1, prog.current / prog.target));
      bg.fillStyle(PALETTE.navyDeep, 0.88);
      bg.fillRoundedRect(textX - barW / 2, barY - barH / 2, barW, barH, 12);
      if (ratio > 0) {
        bg.fillStyle(prog.unlocked ? PALETTE.teal : PALETTE.gold, 1);
        bg.fillRoundedRect(
          textX - barW / 2 + 3,
          barY - barH / 2 + 3,
          Math.max(14, (barW - 6) * ratio),
          barH - 6,
          9,
        );
      }

      const progStr = prog.unlocked
        ? t('completed', lang)
        : `${formatNumber(prog.current)} / ${formatNumber(prog.target)}`;
      const progTxt = scene.add
        .text(textX, barY, progStr, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '21px',
          fontStyle: '800',
          color: PALETTE.creamHex,
          stroke: '#101829',
          strokeThickness: 4,
          rtl: isRtl,
        })
        .setOrigin(0.5);

      card.add([bg, achImg, statusBadge, titleTxt, descTxt, progTxt]);
      contentLayer.add(card);
    });

    const prevBtn = createKenneyButton(scene, {
      x: -240,
      y: 534,
      width: 210,
      height: 80,
      label: t('pagePrev', lang),
      variant: 'navy',
      fontSize: 30,
      onClick: () => {
        page = (page - 1 + totalPages) % totalPages;
        renderPage();
      },
    });
    const pageLbl = scene.add
      .text(0, 534, `${page + 1} / ${totalPages}`, {
        fontFamily: '"Lalezar", "Baloo Bhaijaan 2", sans-serif',
        fontSize: '38px',
        color: PALETTE.navyDeepHex,
      })
      .setOrigin(0.5);
    const nextBtn = createKenneyButton(scene, {
      x: 240,
      y: 534,
      width: 210,
      height: 80,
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
    y: 650,
    width: 360,
    height: 104,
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
      .text(0, -590, `★ ${totalStars} / ${LEVELS.length * 3}`, {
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
            ? `${isRtl ? lvl.nameAr : lvl.nameEn} • ${lvl.timeLimitSec}s`
            : `🎯 ${lvl.targetDeliveries}  •  ⏱ ${lvl.timeLimitSec}s  •  🏢 ${lvl.floorCount}`,
          {
            fontFamily: '"Baloo Bhaijaan 2", sans-serif',
            fontSize: '23px',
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
