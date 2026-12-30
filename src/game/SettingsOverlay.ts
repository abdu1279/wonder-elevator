import Phaser from 'phaser';
import { PALETTE } from '../config/gameConfig';
import { saveManager } from '../state/saveManager';
import { t, type Language } from '../i18n/translations';
import { createKenneyButton, createModalCard } from './UIComponents';
import { soundFX } from './SoundFX';

export interface SettingsOverlayOptions {
  onClose: () => void;
  onLanguageChanged: (lang: Language) => void;
  onResetConfirmed: () => void;
}

export function openSettingsOverlay(
  scene: Phaser.Scene,
  opts: SettingsOverlayOptions,
): Phaser.GameObjects.GameObject[] {
  const created: Phaser.GameObjects.GameObject[] = [];
  const lang = saveManager.get().settings.language;
  const { backdrop, panel } = createModalCard(scene, 880, 1140, t('settings', lang));
  backdrop.setDepth(200);
  panel.setDepth(201);
  created.push(backdrop, panel);

  const destroyAll = () => {
    for (const obj of created) {
      if (obj && obj.active) obj.destroy();
    }
  };

  const makeToggleRow = (
    y: number,
    labelText: string,
    getValue: () => boolean,
    onToggle: (next: boolean) => void,
  ) => {
    const isRtl = lang === 'ar';
    const lbl = scene.add
      .text(isRtl ? 340 : -340, y, labelText, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '36px',
        fontStyle: '700',
        color: PALETTE.darkText,
        rtl: isRtl,
      })
      .setOrigin(isRtl ? 1 : 0, 0.5);
    panel.add(lbl);

    const btnX = isRtl ? -210 : 210;
    const renderToggle = () => {
      const val = getValue();
      const btn = createKenneyButton(scene, {
        x: btnX,
        y,
        width: 240,
        height: 92,
        label: val ? t('on', lang) : t('off', lang),
        variant: val ? 'blue' : 'grey',
        fontSize: 32,
        onClick: () => {
          onToggle(!val);
          btn.destroy();
          renderToggle();
        },
      });
      panel.add(btn);
    };
    renderToggle();
  };

  makeToggleRow(-360, t('music', lang), () => saveManager.get().settings.music, (v) => {
    saveManager.updateSettings({ music: v });
    soundFX.syncMusicWithSettings();
  });
  makeToggleRow(-235, t('sound', lang), () => saveManager.get().settings.sound, (v) => {
    saveManager.updateSettings({ sound: v });
  });
  makeToggleRow(-110, t('vibration', lang), () => saveManager.get().settings.vibration, (v) => {
    saveManager.updateSettings({ vibration: v });
  });
  makeToggleRow(15, t('reducedMotion', lang), () => saveManager.get().settings.reducedMotion, (v) => {
    saveManager.updateSettings({ reducedMotion: v });
  });

  // Language toggle row
  const isRtl = lang === 'ar';
  const langLabel = scene.add
    .text(isRtl ? 340 : -340, 145, t('language', lang), {
      fontFamily: '"Baloo Bhaijaan 2", sans-serif',
      fontSize: '36px',
      fontStyle: '700',
      color: PALETTE.darkText,
      rtl: isRtl,
    })
    .setOrigin(isRtl ? 1 : 0, 0.5);
  panel.add(langLabel);

  const langBtn = createKenneyButton(scene, {
    x: isRtl ? -210 : 210,
    y: 145,
    width: 260,
    height: 96,
    label: lang === 'ar' ? 'العربية' : 'English',
    variant: 'yellow',
    fontSize: 34,
    onClick: () => {
      const nextLang: Language = lang === 'ar' ? 'en' : 'ar';
      saveManager.updateSettings({ language: nextLang });
      if (typeof document !== 'undefined') {
        document.documentElement.lang = nextLang;
        document.documentElement.dir = nextLang === 'ar' ? 'rtl' : 'ltr';
      }
      destroyAll();
      opts.onLanguageChanged(nextLang);
    },
  });
  panel.add(langBtn);

  // Reset Progress button with confirmation
  let confirmingReset = false;
  const resetStatus = scene.add
    .text(0, 250, '', {
      fontFamily: '"Baloo Bhaijaan 2", sans-serif',
      fontSize: '28px',
      fontStyle: '700',
      color: PALETTE.coralHex,
      align: 'center',
      rtl: isRtl,
      wordWrap: { width: 760 },
    })
    .setOrigin(0.5);
  panel.add(resetStatus);

  const resetBtn = createKenneyButton(scene, {
    x: 0,
    y: 330,
    width: 460,
    height: 96,
    label: t('resetProgress', lang),
    variant: 'grey',
    fontSize: 32,
    onClick: () => {
      if (!confirmingReset) {
        confirmingReset = true;
        resetStatus.setText(t('resetConfirm', lang));
      } else {
        saveManager.reset();
        destroyAll();
        opts.onResetConfirmed();
      }
    },
  });
  panel.add(resetBtn);

  // Close button
  const closeBtn = createKenneyButton(scene, {
    x: 0,
    y: 455,
    width: 380,
    height: 108,
    label: t('close', lang),
    variant: 'yellow',
    fontSize: 38,
    onClick: () => {
      destroyAll();
      opts.onClose();
    },
  });
  panel.add(closeBtn);

  return created;
}
