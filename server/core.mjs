import crypto from 'node:crypto';

export const MAX_TOTAL_STARS = 90; // 30 levels * 3 stars
export const MAX_COMBO = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_MAX_FAILURES = 5;

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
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
  // Allow Arabic, Latin letters, digits, spaces, underscore, hyphen
  if (!/^[\u0600-\u06FFa-zA-Z0-9 _-]+$/.test(cleaned)) {
    throw new ApiError(400, 'INVALID_NICKNAME', 'Nickname contains unsupported characters');
  }
  return cleaned;
}

export function validatePin(pin) {
  if (typeof pin !== 'string' || !/^\d{4}$/.test(pin)) {
    throw new ApiError(400, 'INVALID_PIN', 'PIN must be exactly 4 digits');
  }
  return pin;
}

export function hashPin(pin, saltHex = crypto.randomBytes(16).toString('hex')) {
  const derived = crypto.scryptSync(pin, saltHex, 32).toString('hex');
  return { salt: saltHex, hash: derived };
}

export function verifyPin(pin, saltHex, expectedHashHex) {
  if (!saltHex || !expectedHashHex) return false;
  const derived = crypto.scryptSync(pin, saltHex, 32);
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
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
  const maxPlausibleDeliveries = Math.ceil(dur / 1.2) + 4;
  if (d > maxPlausibleDeliveries) {
    throw new ApiError(400, 'INVALID_SCORE', 'Deliveries exceed plausible gameplay rate');
  }

  // Max plausible coins per delivery even with VIP+Genie 3x + Party 2x + x5 combo + boss bonuses
  const maxPlausibleScore = d === 0 ? 40 : d * 260 + 150;
  if (s > maxPlausibleScore) {
    throw new ApiError(400, 'INVALID_SCORE', 'Score exceeds plausible maximum for deliveries');
  }

  return { runId, score: s, deliveries: d, totalStars: st, durationSec: dur, maxCombo: mc };
}

export function sortLeaderboardEntries(entries) {
  return [...entries].sort((a, b) => {
    if (b.bestScore !== a.bestScore) return b.bestScore - a.bestScore;
    if (b.totalStars !== a.totalStars) return b.totalStars - a.totalStars;
    if (b.totalDeliveries !== a.totalDeliveries) return b.totalDeliveries - a.totalDeliveries;
    return (a.createdAt ?? 0) - (b.createdAt ?? 0);
  });
}

export function toPublicProfile(doc) {
  return {
    profileId: doc.profileId,
    nickname: doc.nickname,
    bestScore: doc.bestScore ?? 0,
    totalStars: doc.totalStars ?? 0,
    totalDeliveries: doc.totalDeliveries ?? 0,
  };
}

/**
 * In-memory store for fast deterministic unit tests.
 */
export class InMemoryProfileStore {
  constructor() {
    this.profiles = new Map();
    this.nicknames = new Map(); // normNick -> profileId
    this.sessions = new Map(); // sessionHash -> profileId
    this.submittedRuns = new Set(); // `${profileId}_${runId}`
    this.rateLimits = new Map(); // key -> { count, resetAt }
  }

  async createProfile({ nickname, normNick, pinSalt, pinHash, sessionHash, now }) {
    if (this.nicknames.has(normNick)) {
      throw new ApiError(409, 'NICKNAME_TAKEN', 'Nickname is already taken');
    }
    const profileId = crypto.randomUUID();
    const doc = {
      profileId,
      nickname,
      normNick,
      pinSalt,
      pinHash,
      sessionHash,
      bestScore: 0,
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

  async getProfileByNickname(normNick) {
    const id = this.nicknames.get(normNick);
    if (!id) return null;
    return this.profiles.get(id) ?? null;
  }

  async getProfileBySessionHash(sessionHash) {
    const id = this.sessions.get(sessionHash);
    if (!id) return null;
    return this.profiles.get(id) ?? null;
  }

  async updateSessionHash(profileId, oldSessionHash, newSessionHash, now) {
    const doc = this.profiles.get(profileId);
    if (!doc) return null;
    if (oldSessionHash) this.sessions.delete(oldSessionHash);
    doc.sessionHash = newSessionHash;
    doc.updatedAt = now;
    if (newSessionHash) this.sessions.set(newSessionHash, profileId);
    return doc;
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
    doc.updatedAt = now;
    return doc;
  }

  async submitValidatedRun(profileId, run, now) {
    const doc = this.profiles.get(profileId);
    if (!doc) throw new ApiError(404, 'PROFILE_NOT_FOUND', 'Profile not found');
    const runKey = `${profileId}_${run.runId}`;
    if (this.submittedRuns.has(runKey)) {
      throw new ApiError(409, 'DUPLICATE_SUBMISSION', 'This run was already submitted');
    }
    this.submittedRuns.add(runKey);
    doc.bestScore = Math.max(doc.bestScore, run.score);
    doc.totalStars = Math.max(doc.totalStars, run.totalStars);
    doc.totalDeliveries = doc.totalDeliveries + run.deliveries;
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

  async checkRateLimit(key, now) {
    const rec = this.rateLimits.get(key);
    if (!rec || now >= rec.resetAt) return { blocked: false, retryAfterSec: 0 };
    if (rec.count >= LOGIN_MAX_FAILURES) {
      return { blocked: true, retryAfterSec: Math.ceil((rec.resetAt - now) / 1000) };
    }
    return { blocked: false, retryAfterSec: 0 };
  }

  async recordLoginFailure(key, now) {
    const rec = this.rateLimits.get(key);
    if (!rec || now >= rec.resetAt) {
      this.rateLimits.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    } else {
      rec.count += 1;
    }
  }

  async clearRateLimit(key) {
    this.rateLimits.delete(key);
  }
}

export class ProfileService {
  constructor(store, nowFn = () => Date.now()) {
    this.store = store;
    this.now = nowFn;
  }

  async register({ nickname, pin, confirmPin }) {
    const cleanedNick = validateNickname(nickname);
    const validPin = validatePin(pin);
    if (confirmPin !== undefined && confirmPin !== validPin) {
      throw new ApiError(400, 'PIN_MISMATCH', 'PIN confirmation does not match');
    }
    const normNick = normalizeNickname(cleanedNick);
    const { salt, hash } = hashPin(validPin);
    const sessionToken = generateSessionToken();
    const sessionHash = hashSessionToken(sessionToken);
    const doc = await this.store.createProfile({
      nickname: cleanedNick,
      normNick,
      pinSalt: salt,
      pinHash: hash,
      sessionHash,
      now: this.now(),
    });
    return { ...toPublicProfile(doc), sessionToken };
  }

  async login({ nickname, pin, clientIp = 'unknown' }) {
    const cleanedNick = validateNickname(nickname);
    const validPin = validatePin(pin);
    const normNick = normalizeNickname(cleanedNick);
    const now = this.now();

    const nickKey = `nick:${normNick}`;
    const ipKey = `ip:${clientIp}`;
    const [nickLimit, ipLimit] = await Promise.all([
      this.store.checkRateLimit(nickKey, now),
      this.store.checkRateLimit(ipKey, now),
    ]);
    if (nickLimit.blocked || ipLimit.blocked) {
      const retryAfterSec = Math.max(nickLimit.retryAfterSec, ipLimit.retryAfterSec);
      throw new ApiError(429, 'RATE_LIMITED', 'Too many login attempts. Please wait and try again.', {
        retryAfterSec,
      });
    }

    const doc = await this.store.getProfileByNickname(normNick);
    if (!doc || !verifyPin(validPin, doc.pinSalt, doc.pinHash)) {
      await Promise.all([
        this.store.recordLoginFailure(nickKey, now),
        this.store.recordLoginFailure(ipKey, now),
      ]);
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid nickname or PIN');
    }

    await Promise.all([
      this.store.clearRateLimit(nickKey),
      this.store.clearRateLimit(ipKey),
    ]);

    const sessionToken = generateSessionToken();
    const sessionHash = hashSessionToken(sessionToken);
    const updated = await this.store.updateSessionHash(doc.profileId, doc.sessionHash, sessionHash, now);
    return { ...toPublicProfile(updated), sessionToken };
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

  async logout(sessionToken) {
    const doc = await this.authenticate(sessionToken);
    await this.store.updateSessionHash(doc.profileId, doc.sessionHash, null, this.now());
    return { ok: true };
  }

  async changeNickname(sessionToken, newNickname) {
    const doc = await this.authenticate(sessionToken);
    const cleaned = validateNickname(newNickname);
    const newNorm = normalizeNickname(cleaned);
    const updated = await this.store.changeNickname(doc.profileId, cleaned, newNorm, this.now());
    return toPublicProfile(updated);
  }

  async submitScore(sessionToken, payload) {
    const doc = await this.authenticate(sessionToken);
    const validated = validateScoreSubmission(payload);
    const updated = await this.store.submitValidatedRun(doc.profileId, validated, this.now());
    return toPublicProfile(updated);
  }

  async deleteProfile(sessionToken, pin) {
    const doc = await this.authenticate(sessionToken);
    const validPin = validatePin(pin);
    if (!verifyPin(validPin, doc.pinSalt, doc.pinHash)) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid PIN');
    }
    await this.store.deleteProfile(doc.profileId);
    return { ok: true };
  }

  async getLeaderboard({ limit = 50, sessionToken = null } = {}) {
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 50));
    const all = await this.store.listAllProfiles();
    const sorted = sortLeaderboardEntries(all);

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
      const row = { rank: idx + 1, ...toPublicProfile(doc) };
      if (idx < safeLimit) entries.push(row);
      if (currentProfileId && doc.profileId === currentProfileId) {
        currentPlayer = row;
      }
    });

    return {
      totalPlayers: sorted.length,
      entries,
      currentPlayer,
    };
  }
}
