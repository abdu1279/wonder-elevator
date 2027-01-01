import crypto from 'node:crypto';

export const MAX_TOTAL_STARS = 180; // 60 levels * 3 stars
export const MAX_COMBO = 5;

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export function getRiyadhDateKey(nowMs = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(nowMs));
}

export function normalizeNickname(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function validateNickname(raw) {
  if (typeof raw !== 'string') {
    throw new ApiError(400, 'INVALID_NICKNAME', 'Nickname is required');
  }
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (cleaned.length < 2 || cleaned.length > 20) {
    throw new ApiError(400, 'INVALID_NICKNAME', 'Nickname must be 2 to 20 characters');
  }
  if (!/^[\u0600-\u06FFa-zA-Z0-9 _-]+$/.test(cleaned)) {
    throw new ApiError(400, 'INVALID_NICKNAME', 'Nickname contains unsupported characters');
  }
  return cleaned;
}

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

export function validateScoreSubmission(payload) {
  const { runId, score, deliveries, totalStars, durationSec, maxCombo } = payload ?? {};
  if (typeof runId !== 'string' || !/^[a-zA-Z0-9_-]{8,64}$/.test(runId)) {
    throw new ApiError(400, 'INVALID_RUN_ID', 'Valid runId is required');
  }
  const s = Number(score);
  const d = Number(deliveries);
  const st = Number(totalStars ?? 0);
  const dur = Number(durationSec ?? 0);
  const mc = Number(maxCombo ?? 0);

  if (
    !Number.isInteger(s) ||
    !Number.isInteger(d) ||
    !Number.isInteger(st) ||
    !Number.isFinite(dur) ||
    !Number.isInteger(mc)
  ) {
    throw new ApiError(400, 'INVALID_SCORE', 'Score fields must be valid numbers');
  }

  if (s < 0 || d < 0 || st < 0 || st > MAX_TOTAL_STARS || dur < 0 || dur > 7200 || mc < 0 || mc > MAX_COMBO) {
    throw new ApiError(400, 'INVALID_SCORE', 'Score values out of allowed range');
  }

  if ((s > 0 || d > 0) && dur < 3) {
    throw new ApiError(400, 'INVALID_SCORE', 'Run duration too short for submitted score');
  }

  // Max physically plausible deliveries for the run duration
  const maxPlausibleDeliveries = Math.ceil(dur / 1.1) + 4;
  if (d > maxPlausibleDeliveries) {
    throw new ApiError(400, 'INVALID_SCORE', 'Deliveries exceed plausible gameplay rate');
  }

  // Tightened for new harder scoring (base 6 + 3 fast, VIP 3x / Astronaut 2.5x / Party 2x / combo up to x5)
  const maxPlausibleScore = d === 0 ? 40 : d * 180 + 120;
  if (s > maxPlausibleScore) {
    throw new ApiError(400, 'INVALID_SCORE', 'Score exceeds plausible maximum for deliveries');
  }

  return { runId, score: s, deliveries: d, totalStars: st, durationSec: dur, maxCombo: mc };
}

export function toPublicProfile(doc, todayKey = getRiyadhDateKey()) {
  const dailyBestScore = doc.dailyDateKey === todayKey ? (doc.dailyBestScore ?? 0) : 0;
  return {
    profileId: doc.profileId,
    nickname: doc.nickname,
    isGuest: Boolean(doc.isGuest),
    bestScore: doc.bestScore ?? 0,
    dailyBestScore,
    totalStars: doc.totalStars ?? 0,
    totalDeliveries: doc.totalDeliveries ?? 0,
  };
}

export function sortLeaderboard(entries, tab, todayKey) {
  if (tab === 'today') {
    return entries
      .filter((doc) => doc.dailyDateKey === todayKey && (doc.dailyBestScore ?? 0) > 0)
      .sort((a, b) => {
        const sa = a.dailyBestScore ?? 0;
        const sb = b.dailyBestScore ?? 0;
        if (sb !== sa) return sb - sa;
        if ((b.bestScore ?? 0) !== (a.bestScore ?? 0)) return (b.bestScore ?? 0) - (a.bestScore ?? 0);
        return (a.createdAt ?? 0) - (b.createdAt ?? 0);
      });
  }
  return [...entries].sort((a, b) => {
    if ((b.bestScore ?? 0) !== (a.bestScore ?? 0)) return (b.bestScore ?? 0) - (a.bestScore ?? 0);
    if ((b.totalDeliveries ?? 0) !== (a.totalDeliveries ?? 0)) return (b.totalDeliveries ?? 0) - (a.totalDeliveries ?? 0);
    return (a.createdAt ?? 0) - (b.createdAt ?? 0);
  });
}

/**
 * In-memory store for deterministic unit tests.
 */
export class InMemoryProfileStore {
  constructor() {
    this.profiles = new Map();
    this.nicknames = new Map(); // normNick -> profileId
    this.sessions = new Map(); // sessionHash -> profileId
    this.submittedRuns = new Set(); // `${profileId}_${runId}`
    this.guestCounter = 0;
  }

  async createProfile({ nickname, normNick, isGuest = false, sessionHash, now }) {
    if (this.nicknames.has(normNick)) {
      throw new ApiError(409, 'NICKNAME_TAKEN', 'Nickname is already taken');
    }
    const profileId = crypto.randomUUID();
    const doc = {
      profileId,
      nickname,
      normNick,
      isGuest,
      sessionHash,
      bestScore: 0,
      dailyDateKey: '',
      dailyBestScore: 0,
      totalStars: 0,
      totalDeliveries: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.profiles.set(profileId, doc);
    this.nicknames.set(normNick, profileId);
    this.sessions.set(sessionHash, profileId);
    return doc;
  }

  async createNumberedGuest({ sessionHash, now }) {
    let nickname = '';
    let normNick = '';
    do {
      this.guestCounter += 1;
      nickname = `Guest ${this.guestCounter}`;
      normNick = normalizeNickname(nickname);
    } while (this.nicknames.has(normNick));
    return this.createProfile({ nickname, normNick, isGuest: true, sessionHash, now });
  }

  async getProfileBySessionHash(sessionHash) {
    const id = this.sessions.get(sessionHash);
    if (!id) return null;
    return this.profiles.get(id) ?? null;
  }

  async changeNickname(profileId, newNickname, newNormNick, now) {
    const doc = this.profiles.get(profileId);
    if (!doc) throw new ApiError(404, 'PROFILE_NOT_FOUND', 'Profile not found');
    const existingOwner = this.nicknames.get(newNormNick);
    if (existingOwner && existingOwner !== profileId) {
      throw new ApiError(409, 'NICKNAME_TAKEN', 'Nickname is already taken');
    }
    this.nicknames.delete(doc.normNick);
    this.nicknames.set(newNormNick, profileId);
    doc.nickname = newNickname;
    doc.normNick = newNormNick;
    doc.isGuest = false;
    doc.updatedAt = now;
    return doc;
  }

  async submitValidatedRun(profileId, run, todayKey, now) {
    const doc = this.profiles.get(profileId);
    if (!doc) throw new ApiError(404, 'PROFILE_NOT_FOUND', 'Profile not found');
    const runKey = `${profileId}_${run.runId}`;
    if (this.submittedRuns.has(runKey)) {
      throw new ApiError(409, 'DUPLICATE_SUBMISSION', 'This run was already submitted');
    }
    this.submittedRuns.add(runKey);
    doc.bestScore = Math.max(doc.bestScore ?? 0, run.score);
    const prevDaily = doc.dailyDateKey === todayKey ? (doc.dailyBestScore ?? 0) : 0;
    doc.dailyDateKey = todayKey;
    doc.dailyBestScore = Math.max(prevDaily, run.score);
    doc.totalStars = Math.max(doc.totalStars ?? 0, run.totalStars);
    doc.totalDeliveries = (doc.totalDeliveries ?? 0) + run.deliveries;
    doc.updatedAt = now;
    return doc;
  }

  async deleteProfile(profileId) {
    const doc = this.profiles.get(profileId);
    if (!doc) return false;
    this.nicknames.delete(doc.normNick);
    if (doc.sessionHash) this.sessions.delete(doc.sessionHash);
    this.profiles.delete(profileId);
    for (const key of [...this.submittedRuns]) {
      if (key.startsWith(`${profileId}_`)) this.submittedRuns.delete(key);
    }
    return true;
  }

  async listAllProfiles() {
    return [...this.profiles.values()];
  }
}

export class ProfileService {
  constructor(store, nowFn = () => Date.now()) {
    this.store = store;
    this.now = nowFn;
  }

  async register({ nickname }) {
    const cleanedNick = validateNickname(nickname);
    const normNick = normalizeNickname(cleanedNick);
    const sessionToken = generateSessionToken();
    const sessionHash = hashSessionToken(sessionToken);
    const now = this.now();
    const doc = await this.store.createProfile({
      nickname: cleanedNick,
      normNick,
      isGuest: false,
      sessionHash,
      now,
    });
    return { ...toPublicProfile(doc, getRiyadhDateKey(now)), sessionToken };
  }

  async registerGuest() {
    const sessionToken = generateSessionToken();
    const sessionHash = hashSessionToken(sessionToken);
    const now = this.now();
    const doc = await this.store.createNumberedGuest({ sessionHash, now });
    return { ...toPublicProfile(doc, getRiyadhDateKey(now)), sessionToken };
  }

  async authenticate(sessionToken) {
    if (typeof sessionToken !== 'string' || sessionToken.length < 32) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const doc = await this.store.getProfileBySessionHash(hashSessionToken(sessionToken));
    if (!doc) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Session expired or invalid');
    }
    return doc;
  }

  async changeNickname(sessionToken, newNickname) {
    const doc = await this.authenticate(sessionToken);
    const cleaned = validateNickname(newNickname);
    const newNorm = normalizeNickname(cleaned);
    const now = this.now();
    const updated = await this.store.changeNickname(doc.profileId, cleaned, newNorm, now);
    return toPublicProfile(updated, getRiyadhDateKey(now));
  }

  async submitScore(sessionToken, payload) {
    const doc = await this.authenticate(sessionToken);
    const validated = validateScoreSubmission(payload);
    const now = this.now();
    const todayKey = getRiyadhDateKey(now);
    const updated = await this.store.submitValidatedRun(doc.profileId, validated, todayKey, now);
    return toPublicProfile(updated, todayKey);
  }

  async deleteProfile(sessionToken) {
    const doc = await this.authenticate(sessionToken);
    await this.store.deleteProfile(doc.profileId);
    return { ok: true };
  }

  async getLeaderboard({ tab = 'all_time', limit = 50, sessionToken = null } = {}) {
    const safeTab = tab === 'today' ? 'today' : 'all_time';
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50));
    const todayKey = getRiyadhDateKey(this.now());
    const all = await this.store.listAllProfiles();
    const sorted = sortLeaderboard(all, safeTab, todayKey);

    let currentProfileId = null;
    if (sessionToken) {
      try {
        const me = await this.authenticate(sessionToken);
        currentProfileId = me.profileId;
      } catch {
        currentProfileId = null;
      }
    }

    let currentPlayer = null;
    const entries = [];
    sorted.forEach((doc, idx) => {
      const score = safeTab === 'today' ? (doc.dailyBestScore ?? 0) : (doc.bestScore ?? 0);
      const row = {
        rank: idx + 1,
        profileId: doc.profileId,
        nickname: doc.nickname,
        isGuest: Boolean(doc.isGuest),
        score,
        bestScore: doc.bestScore ?? 0,
        totalStars: doc.totalStars ?? 0,
        totalDeliveries: doc.totalDeliveries ?? 0,
      };
      if (idx < safeLimit) entries.push(row);
      if (currentProfileId && doc.profileId === currentProfileId) {
        currentPlayer = row;
      }
    });

    return {
      tab: safeTab,
      riyadhDate: todayKey,
      totalPlayers: sorted.length,
      entries,
      currentPlayer,
    };
  }
}
