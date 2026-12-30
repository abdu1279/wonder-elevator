import crypto from 'node:crypto';
import http from 'node:http';
import { Firestore } from '@google-cloud/firestore';
import {
  ApiError,
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_MS,
  ProfileService,
} from './core.mjs';

const PORT = Number(process.env.PORT || 8080);
const DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'wonder-elevator-db';

const db = new Firestore({ databaseId: DATABASE_ID });

class FirestoreProfileStore {
  constructor(firestore) {
    this.db = firestore;
    this.profilesCol = firestore.collection('profiles');
    this.nicknamesCol = firestore.collection('nicknames');
    this.runsCol = firestore.collection('submitted_runs');
    this.rateCol = firestore.collection('rate_limits');
  }

  _docId(key) {
    return crypto.createHash('sha256').update(key).digest('hex');
  }

  async createProfile({ nickname, normNick, pinSalt, pinHash, sessionHash, now }) {
    const nickRef = this.nicknamesCol.doc(this._docId(normNick));
    const profileId = crypto.randomUUID();
    const profRef = this.profilesCol.doc(profileId);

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

  async getProfileByNickname(normNick) {
    const nickSnap = await this.nicknamesCol.doc(this._docId(normNick)).get();
    if (!nickSnap.exists) return null;
    const { profileId } = nickSnap.data();
    const profSnap = await this.profilesCol.doc(profileId).get();
    return profSnap.exists ? profSnap.data() : null;
  }

  async getProfileBySessionHash(sessionHash) {
    const q = await this.profilesCol.where('sessionHash', '==', sessionHash).limit(1).get();
    if (q.empty) return null;
    return q.docs[0].data();
  }

  async updateSessionHash(profileId, _oldSessionHash, newSessionHash, now) {
    const ref = this.profilesCol.doc(profileId);
    await ref.update({ sessionHash: newSessionHash, updatedAt: now });
    const snap = await ref.get();
    return snap.data();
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
      const updated = { ...doc, nickname: newNickname, normNick: newNormNick, updatedAt: now };
      tx.update(profRef, { nickname: newNickname, normNick: newNormNick, updatedAt: now });
      return updated;
    });
  }

  async submitValidatedRun(profileId, run, now) {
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
      tx.update(profRef, { bestScore, totalStars, totalDeliveries, updatedAt: now });
      return { ...doc, bestScore, totalStars, totalDeliveries, updatedAt: now };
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
    // Clean up submitted run markers for this profile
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

  async checkRateLimit(key, now) {
    const snap = await this.rateCol.doc(this._docId(key)).get();
    if (!snap.exists) return { blocked: false, retryAfterSec: 0 };
    const rec = snap.data();
    if (now >= rec.resetAt) return { blocked: false, retryAfterSec: 0 };
    if (rec.count >= LOGIN_MAX_FAILURES) {
      return { blocked: true, retryAfterSec: Math.ceil((rec.resetAt - now) / 1000) };
    }
    return { blocked: false, retryAfterSec: 0 };
  }

  async recordLoginFailure(key, now) {
    const ref = this.rateCol.doc(this._docId(key));
    await this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || now >= snap.data().resetAt) {
        tx.set(ref, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
      } else {
        tx.update(ref, { count: snap.data().count + 1 });
      }
    });
  }

  async clearRateLimit(key) {
    await this.rateCol.doc(this._docId(key)).delete();
  }
}

const service = new ProfileService(new FirestoreProfileStore(db));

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

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.length > 0) return xff.split(',')[0].trim();
  return req.socket?.remoteAddress || 'unknown';
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    return res.end();
  }

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  try {
    if (req.method === 'GET' && pathname === '/health') {
      return sendJson(res, 200, { ok: true, service: 'wonder-elevator-api', db: DATABASE_ID });
    }

    if (req.method === 'POST' && pathname === '/api/profiles/register') {
      const body = await readJsonBody(req);
      const data = await service.register(body);
      return sendJson(res, 201, data);
    }

    if (req.method === 'POST' && pathname === '/api/profiles/login') {
      const body = await readJsonBody(req);
      const data = await service.login({ ...body, clientIp: getClientIp(req) });
      return sendJson(res, 200, data);
    }

    if (req.method === 'POST' && pathname === '/api/profiles/logout') {
      const data = await service.logout(getBearerToken(req));
      return sendJson(res, 200, data);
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
      const body = await readJsonBody(req);
      const data = await service.deleteProfile(getBearerToken(req), body.pin);
      return sendJson(res, 200, data);
    }

    if (req.method === 'GET' && pathname === '/api/leaderboard') {
      const limit = Number(url.searchParams.get('limit') || 50);
      const data = await service.getLeaderboard({ limit, sessionToken: getBearerToken(req) });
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
  console.log(`Wonder Elevator API listening on :${PORT} (db=${DATABASE_ID})`);
});
