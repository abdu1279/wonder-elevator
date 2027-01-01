import type { Language } from '../i18n/translations';

export const DEFAULT_LEADERBOARD_API_URL =
  'https://wonder-elevator-api-1040570983357.europe-west2.run.app';

/** Bumped to v2 for the full reset & name-only token auth (no PIN). */
export const PROFILE_SESSION_KEY = 'wonder_elevator_profile_session_v2';

export type LeaderboardTab = 'all_time' | 'today';

export interface OnlineProfile {
  profileId: string;
  nickname: string;
  isGuest?: boolean;
  bestScore: number;
  dailyBestScore?: number;
  dailyDateKey?: string;
  totalStars: number;
  totalDeliveries: number;
}

export interface ProfileSession {
  mode: 'online' | 'offline_guest';
  onboardingSeen: boolean;
  isGuest?: boolean;
  profileId?: string;
  nickname?: string;
  sessionToken?: string;
  bestScore?: number;
  dailyBestScore?: number;
  totalStars?: number;
  totalDeliveries?: number;
}

export interface LeaderboardEntry {
  rank: number;
  profileId: string;
  nickname: string;
  isGuest?: boolean;
  score: number;
  bestScore: number;
  totalStars: number;
  totalDeliveries: number;
}

export interface LeaderboardResponse {
  tab: LeaderboardTab;
  riyadhDate: string;
  totalPlayers: number;
  entries: LeaderboardEntry[];
  currentPlayer: LeaderboardEntry | null;
}

export interface SubmitScorePayload {
  runId: string;
  score: number;
  deliveries: number;
  totalStars: number;
  durationSec: number;
  maxCombo: number;
}

export class ProfileApiError extends Error {
  public readonly code: string;
  public readonly retryAfterSec?: number;
  constructor(code: string, message: string, retryAfterSec?: number) {
    super(message);
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

export function localizeProfileError(err: unknown, lang: Language): string {
  const code = err instanceof ProfileApiError ? err.code : 'NETWORK_ERROR';
  const retry = err instanceof ProfileApiError ? err.retryAfterSec : undefined;
  const ar: Record<string, string> = {
    NICKNAME_TAKEN: 'هذا الاسم مستخدم بالفعل، اختر اسماً آخر.',
    INVALID_NICKNAME: 'الاسم يجب أن يكون من 2 إلى 20 حرفاً (عربي أو إنجليزي أو أرقام).',
    RATE_LIMITED: `محاولات كثيرة. حاول مجدداً بعد ${retry ?? 60} ثانية.`,
    DUPLICATE_SUBMISSION: 'تم إرسال نتيجة هذه الجولة مسبقاً.',
    INVALID_SCORE: 'لم يتم قبول النتيجة للتحقق.',
    UNAUTHORIZED: 'انتهت الجلسة، اختر اسمك مجدداً.',
    NETWORK_ERROR: 'تعذّر الاتصال بالخادم. يمكنك المتابعة واللعب الآن.',
  };
  const en: Record<string, string> = {
    NICKNAME_TAKEN: 'That name is already taken. Please choose another.',
    INVALID_NICKNAME: 'Name must be 2–20 characters (letters, numbers, spaces, _ or -).',
    RATE_LIMITED: `Too many attempts. Please wait ${retry ?? 60}s and try again.`,
    DUPLICATE_SUBMISSION: 'This run score was already submitted.',
    INVALID_SCORE: 'Score could not be validated by the server.',
    UNAUTHORIZED: 'Session expired. Please pick your name again.',
    NETWORK_ERROR: 'Could not reach the server. You can keep playing offline.',
  };
  return (lang === 'ar' ? ar[code] : en[code]) ?? (lang === 'ar' ? ar.NETWORK_ERROR : en.NETWORK_ERROR);
}

export function generateRunId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `run_${Date.now().toString(36)}_${rand}`;
}

export class ProfileApiClient {
  private readonly baseUrl: string;
  private readonly storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  private readonly fetchImpl: typeof fetch;
  private session: ProfileSession;

  constructor(options?: {
    baseUrl?: string;
    storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
    fetchImpl?: typeof fetch;
  }) {
    const envUrl =
      typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_LEADERBOARD_API_URL;
    this.baseUrl = (options?.baseUrl || envUrl || DEFAULT_LEADERBOARD_API_URL).replace(/\/+$/, '');
    const fallbackStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    };
    this.storage =
      options?.storage ?? (typeof window !== 'undefined' ? window.localStorage : fallbackStorage);
    this.fetchImpl =
      options?.fetchImpl ??
      (typeof window !== 'undefined' ? window.fetch.bind(window) : globalThis.fetch);
    this.session = this.loadSession();
  }

  private loadSession(): ProfileSession {
    try {
      const raw = this.storage.getItem(PROFILE_SESSION_KEY);
      if (!raw) return { mode: 'offline_guest', onboardingSeen: false };
      const parsed = JSON.parse(raw) as Partial<ProfileSession>;
      if (parsed.mode === 'online' && parsed.sessionToken && parsed.nickname) {
        return {
          mode: 'online',
          onboardingSeen: true,
          isGuest: Boolean(parsed.isGuest),
          profileId: parsed.profileId,
          nickname: parsed.nickname,
          sessionToken: parsed.sessionToken,
          bestScore: parsed.bestScore ?? 0,
          dailyBestScore: parsed.dailyBestScore ?? 0,
          totalStars: parsed.totalStars ?? 0,
          totalDeliveries: parsed.totalDeliveries ?? 0,
        };
      }
      return {
        mode: 'offline_guest',
        onboardingSeen: Boolean(parsed.onboardingSeen),
      };
    } catch {
      return { mode: 'offline_guest', onboardingSeen: false };
    }
  }

  private saveSession(): void {
    try {
      this.storage.setItem(PROFILE_SESSION_KEY, JSON.stringify(this.session));
    } catch {
      // Ignore storage quota errors
    }
  }

  public getSession(): Readonly<ProfileSession> {
    return this.session;
  }

  public isSignedIn(): boolean {
    return this.session.mode === 'online' && Boolean(this.session.sessionToken);
  }

  public isGuest(): boolean {
    return !this.isSignedIn() || Boolean(this.session.isGuest);
  }

  public hasSeenOnboarding(): boolean {
    return this.session.onboardingSeen;
  }

  public enterOfflineGuestMode(): void {
    this.session = { mode: 'offline_guest', onboardingSeen: true, isGuest: true };
    this.saveSession();
  }

  private async request<T>(
    path: string,
    init: { method?: string; body?: unknown; auth?: boolean } = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (init.auth && this.session.sessionToken) {
      headers.Authorization = `Bearer ${this.session.sessionToken}`;
    }

    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method: init.method ?? 'GET',
        headers,
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      });
    } catch {
      throw new ProfileApiError('NETWORK_ERROR', 'Network error');
    }

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      throw new ProfileApiError(
        typeof data.error === 'string' ? data.error : 'SERVER_ERROR',
        typeof data.message === 'string' ? data.message : 'Request failed',
        typeof data.retryAfterSec === 'number' ? data.retryAfterSec : undefined,
      );
    }
    return data as T;
  }

  /** Register a unique player name (no PIN). Device receives a secret random token. */
  public async registerName(nickname: string): Promise<OnlineProfile> {
    const res = await this.request<OnlineProfile & { sessionToken: string }>('/api/profiles/register', {
      method: 'POST',
      body: { nickname },
    });
    this.session = {
      mode: 'online',
      onboardingSeen: true,
      isGuest: false,
      profileId: res.profileId,
      nickname: res.nickname,
      sessionToken: res.sessionToken,
      bestScore: res.bestScore,
      dailyBestScore: res.dailyBestScore ?? 0,
      totalStars: res.totalStars,
      totalDeliveries: res.totalDeliveries,
    };
    this.saveSession();
    return res;
  }

  /** Skip name entry -> server assigns "Guest 1", "Guest 2", ... with a device token so Guests appear on leaderboard too. */
  public async registerGuest(): Promise<OnlineProfile> {
    const res = await this.request<OnlineProfile & { sessionToken: string }>('/api/profiles/guest', {
      method: 'POST',
    });
    this.session = {
      mode: 'online',
      onboardingSeen: true,
      isGuest: true,
      profileId: res.profileId,
      nickname: res.nickname,
      sessionToken: res.sessionToken,
      bestScore: res.bestScore,
      dailyBestScore: res.dailyBestScore ?? 0,
      totalStars: res.totalStars,
      totalDeliveries: res.totalDeliveries,
    };
    this.saveSession();
    return res;
  }

  public async changeNickname(newNickname: string): Promise<OnlineProfile> {
    const res = await this.request<OnlineProfile>('/api/profiles/nickname', {
      method: 'PATCH',
      auth: true,
      body: { newNickname },
    });
    this.session = {
      ...this.session,
      isGuest: false,
      nickname: res.nickname,
      bestScore: res.bestScore,
      dailyBestScore: res.dailyBestScore ?? this.session.dailyBestScore ?? 0,
      totalStars: res.totalStars,
      totalDeliveries: res.totalDeliveries,
    };
    this.saveSession();
    return res;
  }

  public async submitScore(payload: SubmitScorePayload): Promise<OnlineProfile | null> {
    if (!this.isSignedIn()) return null;
    const res = await this.request<OnlineProfile>('/api/scores/submit', {
      method: 'POST',
      auth: true,
      body: payload,
    });
    this.session = {
      ...this.session,
      bestScore: res.bestScore,
      dailyBestScore: res.dailyBestScore ?? this.session.dailyBestScore ?? 0,
      totalStars: res.totalStars,
      totalDeliveries: res.totalDeliveries,
    };
    this.saveSession();
    return res;
  }

  public async deleteProfile(): Promise<void> {
    await this.request('/api/profiles/me', {
      method: 'DELETE',
      auth: true,
    });
    this.session = { mode: 'offline_guest', onboardingSeen: false, isGuest: true };
    this.saveSession();
  }

  public async getLeaderboard(
    tab: LeaderboardTab = 'all_time',
    limit = 50,
  ): Promise<LeaderboardResponse> {
    return this.request<LeaderboardResponse>(`/api/leaderboard?tab=${tab}&limit=${limit}`, {
      method: 'GET',
      auth: this.isSignedIn(),
    });
  }
}

export const profileApi = new ProfileApiClient();
