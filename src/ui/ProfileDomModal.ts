import type { Language } from '../i18n/translations';
import { formatNumber } from '../i18n/translations';
import {
  localizeProfileError,
  profileApi,
  type LeaderboardResponse,
  type LeaderboardTab,
} from '../services/profileApi';
import { saveManager } from '../state/saveManager';

const STYLE_ID = 'we-profile-modal-styles';
const ROOT_ID = 'we-profile-modal-root';

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #${ROOT_ID} {
      position: fixed;
      inset: 0;
      z-index: 9999;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(11, 18, 32, 0.78);
      backdrop-filter: blur(4px);
      padding: 16px;
      font-family: "Baloo Bhaijaan 2", system-ui, sans-serif;
    }
    .we-card {
      width: 100%;
      max-width: 440px;
      max-height: 90vh;
      overflow-y: auto;
      background: #FFF3DC;
      border: 4px solid #F2B441;
      border-radius: 26px;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45), inset 0 0 0 3px #23324D;
      color: #182338;
      padding: 20px 18px 18px;
      box-sizing: border-box;
    }
    .we-header {
      background: #182338;
      color: #FFF3DC;
      border: 3px solid #F2B441;
      border-radius: 18px;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin-bottom: 14px;
      font-family: "Lalezar", "Baloo Bhaijaan 2", sans-serif;
      font-size: 24px;
      letter-spacing: 0.3px;
    }
    .we-header img { width: 32px; height: 32px; object-fit: contain; }
    .we-tabs {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
    .we-tab {
      flex: 1;
      padding: 10px 8px;
      border-radius: 14px;
      border: 3px solid #23324D;
      background: #E8DFCE;
      color: #182338;
      font-family: "Lalezar", "Baloo Bhaijaan 2", sans-serif;
      font-size: 18px;
      cursor: pointer;
    }
    .we-tab.active {
      background: #2A9D8F;
      color: #FFF3DC;
      border-color: #F2B441;
    }
    .we-subnote {
      text-align: center;
      font-size: 12.5px;
      font-weight: 700;
      color: #3E5070;
      margin-bottom: 10px;
    }
    .we-field { margin-bottom: 12px; }
    .we-field label {
      display: block;
      font-weight: 800;
      font-size: 16px;
      margin-bottom: 6px;
      color: #23324D;
    }
    .we-input {
      width: 100%;
      box-sizing: border-box;
      padding: 12px 14px;
      border-radius: 14px;
      border: 3px solid #23324D;
      background: #FFFFFF;
      color: #182338;
      font-size: 18px;
      font-weight: 700;
      font-family: inherit;
      outline: none;
    }
    .we-input:focus { border-color: #2A9D8F; box-shadow: 0 0 0 3px rgba(42, 157, 143, 0.25); }
    .we-privacy {
      background: #F4E8CE;
      border: 2px solid #D5C19B;
      border-radius: 14px;
      padding: 10px 12px;
      font-size: 13px;
      line-height: 1.45;
      color: #23324D;
      margin-bottom: 12px;
    }
    .we-msg {
      padding: 9px 12px;
      border-radius: 12px;
      font-size: 14px;
      font-weight: 800;
      margin-bottom: 10px;
      display: none;
    }
    .we-msg.error { display: block; background: #FDE2DF; color: #9E261B; border: 2px solid #F26B5B; }
    .we-msg.ok { display: block; background: #D9F4EE; color: #145A52; border: 2px solid #2A9D8F; }
    .we-btn {
      width: 100%;
      padding: 12px 14px;
      border-radius: 16px;
      border: 3px solid #182338;
      font-family: "Lalezar", "Baloo Bhaijaan 2", sans-serif;
      font-size: 20px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      margin-bottom: 8px;
      box-shadow: 0 4px 0 #182338;
      transition: transform 0.08s ease;
    }
    .we-btn:active { transform: translateY(2px); box-shadow: 0 2px 0 #182338; }
    .we-btn:disabled { opacity: 0.6; cursor: wait; }
    .we-btn.coral { background: #F26B5B; color: #FFF3DC; border-color: #F2B441; }
    .we-btn.teal { background: #2A9D8F; color: #FFF3DC; border-color: #F2B441; }
    .we-btn.navy { background: #23324D; color: #FFF3DC; border-color: #F2B441; }
    .we-btn.gold { background: #F2B441; color: #182338; border-color: #182338; }
    .we-btn.danger { background: #C83E37; color: #FFF3DC; border-color: #182338; font-size: 17px; }
    .we-btn img { width: 24px; height: 24px; object-fit: contain; }
    .we-stats-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-bottom: 14px;
    }
    .we-stat-box {
      background: #182338;
      color: #FFF3DC;
      border: 2px solid #F2B441;
      border-radius: 14px;
      padding: 8px 6px;
      text-align: center;
    }
    .we-stat-val { font-family: "Lalezar", sans-serif; font-size: 22px; color: #FFE68F; }
    .we-stat-lbl { font-size: 12px; opacity: 0.9; }
    .we-lb-me {
      background: #182338;
      color: #FFE68F;
      border: 3px solid #F2B441;
      border-radius: 16px;
      padding: 10px 14px;
      margin-bottom: 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 800;
      font-size: 15px;
    }
    .we-lb-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 44vh;
      overflow-y: auto;
      margin-bottom: 12px;
      padding: 2px;
    }
    .we-lb-row {
      display: grid;
      grid-template-columns: 44px 1fr auto;
      align-items: center;
      gap: 10px;
      background: #FFFFFF;
      border: 2.5px solid #23324D;
      border-radius: 14px;
      padding: 10px 12px;
    }
    .we-lb-row.me {
      background: #FFF2C2;
      border-color: #2A9D8F;
      box-shadow: 0 0 0 2.5px rgba(42, 157, 143, 0.35);
    }
    .we-rank-badge {
      width: 36px;
      height: 36px;
      border-radius: 10px;
      background: #23324D;
      color: #FFF3DC;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: "Lalezar", sans-serif;
      font-size: 19px;
    }
    .we-rank-badge.r1 { background: #F2B441; color: #182338; }
    .we-rank-badge.r2 { background: #C4CDD9; color: #182338; }
    .we-rank-badge.r3 { background: #D98A4E; color: #182338; }
    .we-lb-name {
      font-weight: 800;
      font-size: 17px;
      color: #182338;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .we-lb-score {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-family: "Lalezar", sans-serif;
      font-size: 20px;
      color: #23324D;
      background: #F4E8CE;
      border: 2px solid #D5C19B;
      border-radius: 10px;
      padding: 2px 10px;
    }
    .we-lb-score img { width: 18px; height: 18px; }
    .we-divider { height: 2px; background: #E4D2AF; margin: 12px 0; }
    .we-delete-box {
      background: #FDECE9;
      border: 2px solid #F26B5B;
      border-radius: 14px;
      padding: 10px;
      margin-top: 8px;
      margin-bottom: 10px;
    }
  `;
  document.head.appendChild(style);
}

export function closeProfileDomModal(): void {
  const existing = document.getElementById(ROOT_ID);
  if (existing) existing.remove();
}

function createModalShell(lang: Language): { root: HTMLDivElement; card: HTMLDivElement } {
  ensureStyles();
  closeProfileDomModal();
  const root = document.createElement('div');
  root.id = ROOT_ID;
  root.dir = lang === 'ar' ? 'rtl' : 'ltr';
  const card = document.createElement('div');
  card.className = 'we-card';
  root.appendChild(card);
  document.body.appendChild(root);
  return { root, card };
}

function getLocalTotalStars(): number {
  const stars = saveManager.get().levelStars;
  return Object.values(stars).reduce((acc, v) => acc + (Number(v) || 0), 0);
}

/**
 * First visit / Profile modal:
 * - Name ONLY, no PIN! Single field: "اكتب اسمك" / "Enter your name".
 * - Skip button creates a server-numbered Guest ("Guest 1", "Guest 2", ...) with a device token.
 */
export function openProfileModal(options: {
  onClose: () => void;
  onAuthChanged?: () => void;
}): void {
  const lang = saveManager.get().settings.language;
  const isAr = lang === 'ar';
  const { root, card } = createModalShell(lang);

  const finish = (changed = false) => {
    closeProfileDomModal();
    if (changed) options.onAuthChanged?.();
    options.onClose();
  };

  let showDeleteConfirm = false;

  const handleSkipAsGuest = async (btn?: HTMLButtonElement) => {
    if (btn) btn.disabled = true;
    try {
      await profileApi.registerGuest();
      finish(true);
    } catch {
      // Offline fallback so player can always continue playing
      profileApi.enterOfflineGuestMode();
      finish(true);
    }
  };

  root.addEventListener('click', (e) => {
    if (e.target === root) {
      if (!profileApi.hasSeenOnboarding()) {
        void handleSkipAsGuest();
      } else {
        finish(false);
      }
    }
  });

  const render = () => {
    const session = profileApi.getSession();
    const isOnline = profileApi.isSignedIn();
    card.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'we-header';
    header.innerHTML = `<img src="./assets/icons/users.png" alt=""><span>${
      isOnline
        ? isAr
          ? 'ملف اللاعب'
          : 'Player Profile'
        : isAr
          ? 'أهلاً بك في أسانسير العجايب'
          : 'Welcome to Wonder Elevator'
    }</span>`;
    card.appendChild(header);

    const msgBox = document.createElement('div');
    msgBox.className = 'we-msg';
    card.appendChild(msgBox);
    const showMsg = (text: string, type: 'error' | 'ok') => {
      msgBox.textContent = text;
      msgBox.className = `we-msg ${type}`;
    };

    if (!isOnline) {
      const form = document.createElement('form');
      form.innerHTML = `
        <div class="we-field">
          <label>${isAr ? 'اكتب اسمك' : 'Enter your name'}</label>
          <input class="we-input" name="nickname" maxlength="20" autocomplete="nickname" placeholder="${
            isAr ? 'اكتب اسمك' : 'Enter your name'
          }" required />
        </div>
        <div class="we-privacy">
          ${
            isAr
              ? '🔒 يتم حفظ اسمك على هذا الجهاز برمز سري تلقائي لمرة واحدة فقط حتى لا تكتبه مجدداً. تُحفظ نقاطك واسمك فقط للوحة الصدارة.'
              : '🔒 Your name is saved on this device with a secret random token so you never type it again. Only your name and score are stored for the leaderboard.'
          }
        </div>
        <button type="submit" class="we-btn coral">
          <img src="./assets/icons/verified.png" alt="">
          <span>${isAr ? 'ابدأ اللعب' : 'Start Playing'}</span>
        </button>
      `;

      form.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const nickname = String(fd.get('nickname') || '').trim();
        const submitBtn = form.querySelector('button[type="submit"]') as HTMLButtonElement;
        submitBtn.disabled = true;
        try {
          await profileApi.registerName(nickname);
          finish(true);
        } catch (err) {
          showMsg(localizeProfileError(err, lang), 'error');
          submitBtn.disabled = false;
        }
      };
      card.appendChild(form);

      const skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.className = 'we-btn navy';
      skipBtn.textContent = isAr ? 'تخطي (اللعب كضيف في الصدارة)' : 'Skip (Play as Numbered Guest)';
      skipBtn.onclick = () => {
        void handleSkipAsGuest(skipBtn);
      };
      card.appendChild(skipBtn);
      return;
    }

    // Signed-in Profile Management (named or server-numbered Guest)
    const localSave = saveManager.get();
    const stats = document.createElement('div');
    stats.className = 'we-stats-grid';
    stats.innerHTML = `
      <div class="we-stat-box">
        <div class="we-stat-val">${formatNumber(Math.max(session.bestScore ?? 0, localSave.bestScore))}</div>
        <div class="we-stat-lbl">${isAr ? 'أعلى نقاط' : 'Best Score'}</div>
      </div>
      <div class="we-stat-box">
        <div class="we-stat-val">${formatNumber(Math.max(session.totalStars ?? 0, getLocalTotalStars()))}</div>
        <div class="we-stat-lbl">${isAr ? 'النجوم' : 'Stars'}</div>
      </div>
      <div class="we-stat-box">
        <div class="we-stat-val">${formatNumber(Math.max(session.totalDeliveries ?? 0, localSave.totalDelivered))}</div>
        <div class="we-stat-lbl">${isAr ? 'التوصيلات' : 'Deliveries'}</div>
      </div>
    `;
    card.appendChild(stats);

    const statusLine = document.createElement('div');
    statusLine.className = 'we-privacy';
    statusLine.innerHTML = isAr
      ? `✅ اسمك الحالي: <strong>${escapeHtml(session.nickname ?? '')}</strong> — محفوظ تلقائياً على هذا الجهاز.`
      : `✅ Signed in as <strong>${escapeHtml(session.nickname ?? '')}</strong> — saved automatically on this device.`;
    card.appendChild(statusLine);

    // Change Nickname form (also lets Guests pick a custom unique name)
    const renameForm = document.createElement('form');
    renameForm.innerHTML = `
      <div class="we-field">
        <label>${isAr ? 'تغيير الاسم (إذا كان متاحاً)' : 'Change Name (if available)'}</label>
        <input class="we-input" name="newNickname" maxlength="20" value="${escapeHtml(session.nickname ?? '')}" required />
      </div>
      <button type="submit" class="we-btn teal">
        <img src="./assets/icons/check.png" alt="">
        <span>${isAr ? 'حفظ الاسم' : 'Save Name'}</span>
      </button>
    `;
    renameForm.onsubmit = async (e) => {
      e.preventDefault();
      const newNick = String(new FormData(renameForm).get('newNickname') || '').trim();
      const btn = renameForm.querySelector('button[type="submit"]') as HTMLButtonElement;
      btn.disabled = true;
      try {
        await profileApi.changeNickname(newNick);
        showMsg(isAr ? 'تم تحديث الاسم بنجاح!' : 'Name updated!', 'ok');
        options.onAuthChanged?.();
        setTimeout(render, 500);
      } catch (err) {
        showMsg(localizeProfileError(err, lang), 'error');
        btn.disabled = false;
      }
    };
    card.appendChild(renameForm);

    const divider = document.createElement('div');
    divider.className = 'we-divider';
    card.appendChild(divider);

    if (!showDeleteConfirm) {
      const delToggle = document.createElement('button');
      delToggle.type = 'button';
      delToggle.className = 'we-btn danger';
      delToggle.textContent = isAr ? 'حذف ملفي من لوحة الصدارة' : 'Delete My Online Profile';
      delToggle.onclick = () => {
        showDeleteConfirm = true;
        render();
      };
      card.appendChild(delToggle);
    } else {
      const delBox = document.createElement('div');
      delBox.className = 'we-delete-box';
      delBox.innerHTML = `
        <div style="font-size:14px;font-weight:800;color:#9E261B;margin-bottom:8px;">
          ${
            isAr
              ? '⚠️ سيؤدي هذا إلى حذف اسمك ونتائجك من لوحة الصدارة نهائياً. هل أنت متأكد؟'
              : '⚠️ This permanently deletes your online profile and leaderboard entry. Are you sure?'
          }
        </div>
        <button type="button" class="we-btn danger" data-confirm="1">${isAr ? 'تأكيد الحذف النهائي' : 'Confirm Permanent Delete'}</button>
        <button type="button" class="we-btn navy" data-cancel="1">${isAr ? 'إلغاء' : 'Cancel'}</button>
      `;
      (delBox.querySelector('[data-cancel="1"]') as HTMLButtonElement).onclick = () => {
        showDeleteConfirm = false;
        render();
      };
      (delBox.querySelector('[data-confirm="1"]') as HTMLButtonElement).onclick = async (e) => {
        const btn = e.currentTarget as HTMLButtonElement;
        btn.disabled = true;
        try {
          await profileApi.deleteProfile();
          finish(true);
        } catch (err) {
          showMsg(localizeProfileError(err, lang), 'error');
          btn.disabled = false;
        }
      };
      card.appendChild(delBox);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'we-btn gold';
    closeBtn.textContent = isAr ? 'إغلاق' : 'Close';
    closeBtn.onclick = () => finish(false);
    card.appendChild(closeBtn);
  };

  render();
}

/**
 * Two-tab Global Leaderboard:
 * - "الأساطير" (all_time)
 * - "أبطال اليوم" (today — resets at midnight Asia/Riyadh)
 * Shows rank, name, and score; highlights current player.
 */
export function openLeaderboardModal(options: {
  onClose: () => void;
  onOpenProfile?: () => void;
}): void {
  const lang = saveManager.get().settings.language;
  const isAr = lang === 'ar';
  const { root, card } = createModalShell(lang);

  let activeTab: LeaderboardTab = 'all_time';

  const close = () => {
    closeProfileDomModal();
    options.onClose();
  };

  root.addEventListener('click', (e) => {
    if (e.target === root) close();
  });

  const buildShell = (): HTMLDivElement => {
    card.innerHTML = '';

    const header = document.createElement('div');
    header.className = 'we-header';
    header.innerHTML = `<img src="./assets/icons/trophy.png" alt=""><span>${
      isAr ? 'لوحة الصدارة' : 'Leaderboard'
    }</span>`;
    card.appendChild(header);

    const tabs = document.createElement('div');
    tabs.className = 'we-tabs';

    const legendsTab = document.createElement('button');
    legendsTab.type = 'button';
    legendsTab.className = `we-tab ${activeTab === 'all_time' ? 'active' : ''}`;
    legendsTab.textContent = isAr ? '🏆 الأساطير' : '🏆 Legends';
    legendsTab.onclick = () => {
      if (activeTab !== 'all_time') {
        activeTab = 'all_time';
        loadTab();
      }
    };

    const todayTab = document.createElement('button');
    todayTab.type = 'button';
    todayTab.className = `we-tab ${activeTab === 'today' ? 'active' : ''}`;
    todayTab.textContent = isAr ? '⚡ أبطال اليوم' : "⚡ Today's Heroes";
    todayTab.onclick = () => {
      if (activeTab !== 'today') {
        activeTab = 'today';
        loadTab();
      }
    };

    tabs.append(legendsTab, todayTab);
    card.appendChild(tabs);

    const body = document.createElement('div');
    card.appendChild(body);
    return body;
  };

  const renderData = (body: HTMLDivElement, data: LeaderboardResponse) => {
    const session = profileApi.getSession();
    body.innerHTML = '';

    if (data.tab === 'today') {
      const note = document.createElement('div');
      note.className = 'we-subnote';
      note.textContent = isAr
        ? `تتجدد يومياً الساعة 12:00 منتصف الليل بتوقيت الرياض (${data.riyadhDate})`
        : `Resets daily at midnight Asia/Riyadh (${data.riyadhDate})`;
      body.appendChild(note);
    }

    // Current player highlight banner
    const meBanner = document.createElement('div');
    meBanner.className = 'we-lb-me';
    if (data.currentPlayer) {
      meBanner.innerHTML = `
        <span>${isAr ? `ترتيبك: #${data.currentPlayer.rank}` : `Your Rank: #${data.currentPlayer.rank}`} — ${escapeHtml(data.currentPlayer.nickname)}</span>
        <span>${formatNumber(data.currentPlayer.score)}</span>
      `;
    } else if (profileApi.isSignedIn()) {
      meBanner.innerHTML = `
        <span>${escapeHtml(session.nickname ?? '')}</span>
        <span>${
          data.tab === 'today'
            ? isAr
              ? 'العب اليوم لتظهر هنا!'
              : 'Play today to rank!'
            : isAr
              ? 'العب جولة لتظهر!'
              : 'Play a run to rank!'
        }</span>
      `;
    } else {
      meBanner.innerHTML = `<span>${
        isAr ? 'اختر اسمك لتظهر في الصدارة!' : 'Pick a name to join the leaderboard!'
      }</span>`;
    }
    body.appendChild(meBanner);

    const list = document.createElement('div');
    list.className = 'we-lb-list';

    if (data.entries.length === 0) {
      list.innerHTML = `<div style="text-align:center;padding:24px 10px;font-weight:800;color:#23324D;">
        ${
          data.tab === 'today'
            ? isAr
              ? 'لا يوجد أبطال اليوم بعد — كن أول بطل!'
              : 'No heroes yet today — claim #1!'
            : isAr
              ? 'لا يوجد لاعبون بعد — كن الأول في الصدارة!'
              : 'No players yet — be the first!'
        }
      </div>`;
    } else {
      for (const row of data.entries) {
        const isMe = Boolean(session.profileId && row.profileId === session.profileId);
        const item = document.createElement('div');
        item.className = `we-lb-row ${isMe ? 'me' : ''}`;
        const badgeClass = row.rank === 1 ? 'r1' : row.rank === 2 ? 'r2' : row.rank === 3 ? 'r3' : '';
        item.innerHTML = `
          <div class="we-rank-badge ${badgeClass}">#${row.rank}</div>
          <div class="we-lb-name">${escapeHtml(row.nickname)}${isMe ? (isAr ? ' (أنت)' : ' (You)') : ''}</div>
          <div class="we-lb-score">
            <img src="./assets/icons/coin.png" alt="">
            <span>${formatNumber(row.score)}</span>
          </div>
        `;
        list.appendChild(item);
      }
    }
    body.appendChild(list);

    if (!profileApi.isSignedIn() && options.onOpenProfile) {
      const joinBtn = document.createElement('button');
      joinBtn.type = 'button';
      joinBtn.className = 'we-btn teal';
      joinBtn.innerHTML = `<img src="./assets/icons/users.png" alt=""><span>${
        isAr ? 'اكتب اسمك' : 'Enter Your Name'
      }</span>`;
      joinBtn.onclick = () => {
        closeProfileDomModal();
        options.onOpenProfile?.();
      };
      body.appendChild(joinBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'we-btn coral';
    closeBtn.textContent = isAr ? 'إغلاق' : 'Close';
    closeBtn.onclick = close;
    body.appendChild(closeBtn);
  };

  const renderError = (body: HTMLDivElement, err: unknown) => {
    body.innerHTML = `<div class="we-msg error" style="display:block;">${escapeHtml(
      localizeProfileError(err, lang),
    )}</div>`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'we-btn coral';
    closeBtn.textContent = isAr ? 'إغلاق' : 'Close';
    closeBtn.onclick = close;
    body.appendChild(closeBtn);
  };

  const loadTab = () => {
    const body = buildShell();
    body.innerHTML = `<div style="text-align:center;padding:28px 10px;font-weight:800;font-size:17px;">
      ${isAr ? 'جاري تحميل الترتيب...' : 'Loading rankings...'}
    </div>`;
    const requestedTab = activeTab;
    profileApi
      .getLeaderboard(requestedTab, 50)
      .then((data) => {
        if (activeTab === requestedTab) renderData(body, data);
      })
      .catch((err) => {
        if (activeTab === requestedTab) renderError(body, err);
      });
  };

  loadTab();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
