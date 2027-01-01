import crypto from 'node:crypto';
import http from 'node:http';
import { Firestore } from '@google-cloud/firestore';
import { ApiError, normalizeNickname, ProfileService } from './core.mjs';

const PORT = Number(process.env.PORT || 8080);
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'wonder-elevator-db';

const db = new Firestore({ databaseId: DATABASE_ID });

class FirestoreProfileStore {
  constructor(firestore) {
    this.db = firestore;
    this.profilesCol = firestore.collection('profiles');
    this.nicknamesCol = firestore.collection('nicknames');
    this.runsCol = firestore.collection('submitted_runs');
    this.metaCol = firestore.collection('meta');
  }

  _docId(key) {
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  async createProfile({ nickname, normNick, isGuest = false, sessionHash, now }) {
    const nickRef = this.nicknamesCol.doc(this._docId(normNick));
    const profileId = crypto.randomUUID();
    const profRef = this.profilesCol.doc(profileId);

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

    await this.db.runTransaction(async (tx) => {
      const existing = await tx.get(nickRef);
      if (existing.exists) {
        throw new ApiError(409, 'NICKNAME_TAKEN', 'Nickname is already taken');
      }
      tx.set(nickRef, { profileId, normNick, createdAt: now });
      tx.set(profRef, doc);
    });
    return doc;
  }

  async createNumberedGuest({ sessionHash, now }) {
    const counterRef = this.metaCol.doc('guest_counter');
    const profileId = crypto.randomUUID();
    const profRef = this.profilesCol.doc(profileId);

    return this.db.runTransaction(async (tx) => {
      const cSnap = await tx.get(counterRef);
      let nextNum = cSnap.exists ? Number(cSnap.data().count || 0) + 1 : 1;
      let nickname = `Guest ${nextNum}`;
      let normNick = normalizeNickname(nickname);
      let nickRef = this.nicknamesCol.doc(this._docId(normNick));

      // Skip if someone manually registered "Guest N"
      for (let tries = 0; tries < 10; tries++) {
        const taken = await tx.get(nickRef);
        if (!taken.exists) break;
        nextNum += 1;
        nickname = `Guest ${nextNum}`;
        normNick = normalizeNickname(nickname);
        nickRef = this.nicknamesCol.doc(this._docId(normNick));
      }

      const doc = {
        profileId,
        nickname,
        normNick,
        isGuest: true,
        sessionHash,
        bestScore: 0,
        dailyDateKey: '',
        dailyBestScore: 0,
        totalStars: 0,
        totalDeliveries: 0,
        createdAt: now,
        updatedAt: now,
      };
      tx.set(counterRef, { count: nextNum, updatedAt: now });
      tx.set(nickRef, { profileId, normNick, createdAt: now });
      tx.set(profRef, doc);
      return doc;
    });
  }

  async getProfileBySessionHash(sessionHash) {
    const q = await this.profilesCol.where('sessionHash', '==', sessionHash).limit(1).get();
    if (q.empty) return null;
    return q.docs[0].data();
  }

  async changeNickname(profileId, newNickname, newNormNick, now) {
    const profRef = this.profilesCol.doc(profileId);
    const newNickRef = this.nicknamesCol.doc(this._docId(newNormNick));

    return this.db.runTransaction(async (tx) => {
      const profSnap = await tx.get(profRef);
      if (!profSnap.exists) {
        throw new ApiError(404, 'PROFILE_NOT_FOUND', 'Profile not found');
      }
      const doc = profSnap.data();
      const oldNickRef = this.nicknamesCol.doc(this._docId(doc.normNick));
      if (doc.normNick !== newNormNick) {
        const takenSnap = await tx.get(newNickRef);
        if (takenSnap.exists && takenSnap.data().profileId !== profileId) {
          throw new ApiError(409, 'NICKNAME_TAKEN', 'Nickname is already taken');
        }
        tx.delete(oldNickRef);
        tx.set(newNickRef, { profileId, normNick: newNormNick, createdAt: now });
      }
      const updated = {
        ...doc,
        nickname: newNickname,
        normNick: newNormNick,
        isGuest: false,
        updatedAt: now,
      };
      tx.update(profRef, {
        nickname: newNickname,
        normNick: newNormNick,
        isGuest: false,
        updatedAt: now,
      });
      return updated;
    });
  }

  async submitValidatedRun(profileId, run, todayKey, now) {
    const profRef = this.profilesCol.doc(profileId);
    const runRef = this.runsCol.doc(this._docId(`${profileId}_${run.runId}`));

    return this.db.runTransaction(async (tx) => {
      const [profSnap, runSnap] = await Promise.all([tx.get(profRef), tx.get(runRef)]);
      if (!profSnap.exists) {
        throw new ApiError(404, 'PROFILE_NOT_FOUND', 'Profile not found');
      }
      if (runSnap.exists) {
        throw new ApiError(409, 'DUPLICATE_SUBMISSION', 'This run was already submitted');
      }
      const doc = profSnap.data();
      const bestScore = Math.max(doc.bestScore ?? 0, run.score);
      const prevDaily = doc.dailyDateKey === todayKey ? (doc.dailyBestScore ?? 0) : 0;
      const dailyBestScore = Math.max(prevDaily, run.score);
      const totalStars = Math.max(doc.totalStars ?? 0, run.totalStars);
      const totalDeliveries = (doc.totalDeliveries ?? 0) + run.deliveries;

      tx.set(runRef, {
        profileId,
        runId: run.runId,
        score: run.score,
        deliveries: run.deliveries,
        totalStars: run.totalStars,
        durationSec: run.durationSec,
        createdAt: now,
      });
      tx.update(profRef, {
        bestScore,
        dailyDateKey: todayKey,
        dailyBestScore,
        totalStars,
        totalDeliveries,
        updatedAt: now,
      });
      return {
        ...doc,
        bestScore,
        dailyDateKey: todayKey,
        dailyBestScore,
        totalStars,
        totalDeliveries,
        updatedAt: now,
      };
    });
  }

  async deleteProfile(profileId) {
    const profRef = this.profilesCol.doc(profileId);
    await this.db.runTransaction(async (tx) => {
      const profSnap = await tx.get(profRef);
      if (!profSnap.exists) return;
      const doc = profSnap.data();
      const nickRef = this.nicknamesCol.doc(this._docId(doc.normNick));
      tx.delete(nickRef);
      tx.delete(profRef);
    });
    const runsSnap = await this.runsCol.where('profileId', '==', profileId).limit(500).get();
    if (!runsSnap.empty) {
      const batch = this.db.batch();
      runsSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    return true;
  }

  async listAllProfiles() {
    const snap = await this.profilesCol.limit(500).get();
    return snap.docs.map((d) => d.data());
  }
}

const service = new ProfileService(new FirestoreProfileStore(db));

let resetV2Summary = null;
async function runOneTimeResetV2() {
  const markerRef = db.collection('meta').doc('reset_v2_20270101');
  const markerSnap = await markerRef.get();
  if (markerSnap.exists) {
    resetV2Summary = markerSnap.data();
    return;
  }
  const clearCol = async (colName) => {
    let total = 0;
    while (true) {
      const snap = await db.collection(colName).limit(400).get();
      if (snap.empty) break;
      const batch = db.batch();
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      total += snap.size;
    }
    return total;
  };
  const profilesDeleted = await clearCol('profiles');
  const nicknamesDeleted = await clearCol('nicknames');
  const runsDeleted = await clearCol('submitted_runs');
  const rateLimitsDeleted = await clearCol('rate_limits');
  await db.collection('meta').doc('guest_counter').delete().catch(() => {});
  resetV2Summary = {
    profilesDeleted,
    nicknamesDeleted,
    runsDeleted,
    rateLimitsDeleted,
    completedAt: Date.now(),
  };
  await markerRef.set(resetV2Summary);
  console.log('Completed one-time v2 Firestore reset:', JSON.stringify(resetV2Summary));
}
const resetReady = runOneTimeResetV2().catch((e) => {
  console.error('Reset v2 error:', e);
});

const ALLOWED_ORIGINS = new Set([
  'https://abdu1279.github.io',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:4173',
]);

function setCorsHeaders(req, res) {
  const origin = req.headers.origin;
  if (
    origin &&
    (ALLOWED_ORIGINS.has(origin) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
      origin.endsWith('.run.app') ||
      origin.endsWith('.cloud.run'))
  ) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 16384) {
        reject(new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new ApiError(400, 'INVALID_JSON', 'Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function getBearerToken(req) {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  return null;
}

const server = http.createServer(async (req, res) => {
  await resetReady;
  setCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    if (req.method === 'GET' && pathname === '/health') {
      return sendJson(res, 200, {
        ok: true,
        service: 'wonder-elevator-api',
        db: DATABASE_ID,
        v: 2,
        resetV2: resetV2Summary,
      });
    }

    if (req.method === 'POST' && pathname === '/api/profiles/register') {
      const body = await readJsonBody(req);
      const data = await service.register(body);
      return sendJson(res, 201, data);
    }

    if (req.method === 'POST' && pathname === '/api/profiles/guest') {
      const data = await service.registerGuest();
      return sendJson(res, 201, data);
    }

    if (req.method === 'PATCH' && pathname === '/api/profiles/nickname') {
      const body = await readJsonBody(req);
      const data = await service.changeNickname(getBearerToken(req), body.newNickname);
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/scores/submit') {
      const body = await readJsonBody(req);
      const data = await service.submitScore(getBearerToken(req), body);
      return sendJson(res, 200, data);
    }

    if (req.method === 'DELETE' && pathname === '/api/profiles/me') {
      const data = await service.deleteProfile(getBearerToken(req));
      return sendJson(res, 200, data);
    }

    if (req.method === 'GET' && pathname === '/api/leaderboard') {
      const limit = Number(url.searchParams.get('limit') || 50);
      const tab = url.searchParams.get('tab') || 'all_time';
      const data = await service.getLeaderboard({ tab, limit, sessionToken: getBearerToken(req) });
      return sendJson(res, 200, data);
    }

    return sendJson(res, 404, { error: 'NOT_FOUND', message: 'Endpoint not found' });
  } catch (err) {
    if (err instanceof ApiError) {
      return sendJson(res, err.status, {
        error: err.code,
        message: err.message,
        ...err.extra,
      });
    }
    console.error('Unhandled API error:', err);
    return sendJson(res, 500, { error: 'INTERNAL_ERROR', message: 'Server error' });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Wonder Elevator API v2 listening on :${PORT} (db=${DATABASE_ID})`);
});
