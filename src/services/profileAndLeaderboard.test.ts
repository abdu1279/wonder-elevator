import { describe, expect, it } from 'vitest';
// @ts-expect-error ESM server core module tested directly in Node/Vitest
import { InMemoryProfileStore, ProfileService } from '../../server/core.mjs';
import { ProfileApiClient, PROFILE_SESSION_KEY } from './profileApi';

describe('Online Profile & Global Leaderboard Backend Core', () => {
  it('creates a unique profile, hashes 4-digit PIN with scrypt (never plaintext), and rejects invalid/mismatched PIN', async () => {
    const store = new InMemoryProfileStore();
    const svc = new ProfileService(store);

    // Reject non-4-digit PIN
    await expect(svc.register({ nickname: 'Ali', pin: '123', confirmPin: '123' })).rejects.toMatchObject({
      code: 'INVALID_PIN',
    });
    await expect(svc.register({ nickname: 'Ali', pin: '12ab', confirmPin: '12ab' })).rejects.toMatchObject({
      code: 'INVALID_PIN',
    });

    // Reject mismatched confirm PIN
    await expect(svc.register({ nickname: 'Ali', pin: '1234', confirmPin: '4321' })).rejects.toMatchObject({
      code: 'PIN_MISMATCH',
    });

    // Register valid Arabic + English nickname
    const created = await svc.register({ nickname: 'بطل_المصعد', pin: '2580', confirmPin: '2580' });
    expect(created.nickname).toBe('بطل_المصعد');
    expect(created.sessionToken).toBeTruthy();
    // Never expose PIN or pinHash in response
    expect('pin' in created).toBe(false);
    expect('pinHash' in created).toBe(false);

    // Stored record hashes PIN and never stores '2580' in plain text
    const stored = await store.getProfileByNickname('بطل_المصعد');
    expect(stored.pinHash).not.toBe('2580');
    expect(stored.pinHash.length).toBe(64);
    expect(stored.pinSalt.length).toBe(32);
  });

  it('rejects duplicate nicknames (case-insensitive) and supports changing nickname only when available', async () => {
    const store = new InMemoryProfileStore();
    const svc = new ProfileService(store);

    const p1 = await svc.register({ nickname: 'HeroOne', pin: '1111', confirmPin: '1111' });
    await svc.register({ nickname: 'HeroTwo', pin: '2222', confirmPin: '2222' });

    // Duplicate registration (different casing) fails
    await expect(svc.register({ nickname: 'heroone', pin: '3333', confirmPin: '3333' })).rejects.toMatchObject({
      code: 'NICKNAME_TAKEN',
    });

    // Cannot change HeroOne -> HeroTwo (taken)
    await expect(svc.changeNickname(p1.sessionToken, 'herotwo')).rejects.toMatchObject({
      code: 'NICKNAME_TAKEN',
    });

    // Can change HeroOne -> SuperHero (available), and HeroOne becomes free
    const renamed = await svc.changeNickname(p1.sessionToken, 'SuperHero');
    expect(renamed.nickname).toBe('SuperHero');
    const p3 = await svc.register({ nickname: 'HeroOne', pin: '4444', confirmPin: '4444' });
    expect(p3.nickname).toBe('HeroOne');
  });

  it('authenticates with nickname + PIN, rejects invalid PIN, and rate-limits repeated failures', async () => {
    const store = new InMemoryProfileStore();
    let now = 1_700_000_000_000;
    const svc = new ProfileService(store, () => now);

    await svc.register({ nickname: 'Noor', pin: '9090', confirmPin: '9090' });

    // 5 failed attempts -> 6th attempt is rate-limited (429)
    for (let i = 0; i < 5; i++) {
      await expect(svc.login({ nickname: 'Noor', pin: '0000', clientIp: '1.2.3.4' })).rejects.toMatchObject({
        code: 'INVALID_CREDENTIALS',
      });
    }
    await expect(svc.login({ nickname: 'Noor', pin: '9090', clientIp: '1.2.3.4' })).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      status: 429,
    });

    // After rate-limit window expires, valid PIN logs in cleanly
    now += 16 * 60 * 1000;
    const logged = await svc.login({ nickname: 'Noor', pin: '9090', clientIp: '1.2.3.4' });
    expect(logged.nickname).toBe('Noor');
    expect(logged.sessionToken).toBeTruthy();

    // Logout revokes session token
    await svc.logout(logged.sessionToken);
    await expect(svc.changeNickname(logged.sessionToken, 'Noor2')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('validates scores server-side, blocks arbitrary/impossible scores and duplicate runIds, and sorts leaderboard correctly', async () => {
    const store = new InMemoryProfileStore();
    const svc = new ProfileService(store);

    const a = await svc.register({ nickname: 'PlayerA', pin: '1111', confirmPin: '1111' });
    const b = await svc.register({ nickname: 'PlayerB', pin: '2222', confirmPin: '2222' });
    const c = await svc.register({ nickname: 'PlayerC', pin: '3333', confirmPin: '3333' });

    // Reject impossible arbitrary score (999999 coins for 2 deliveries)
    await expect(
      svc.submitScore(a.sessionToken, {
        runId: 'run_cheat_001',
        score: 999999,
        deliveries: 2,
        totalStars: 3,
        durationSec: 40,
        maxCombo: 2,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_SCORE' });

    // Reject stars above 90
    await expect(
      svc.submitScore(a.sessionToken, {
        runId: 'run_cheat_002',
        score: 100,
        deliveries: 5,
        totalStars: 120,
        durationSec: 40,
        maxCombo: 2,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_SCORE' });

    // Valid submissions
    await svc.submitScore(a.sessionToken, {
      runId: 'run_valid_a1',
      score: 300,
      deliveries: 15,
      totalStars: 12,
      durationSec: 90,
      maxCombo: 4,
    });
    // Reject duplicate submission of same runId
    await expect(
      svc.submitScore(a.sessionToken, {
        runId: 'run_valid_a1',
        score: 300,
        deliveries: 15,
        totalStars: 12,
        durationSec: 90,
        maxCombo: 4,
      }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_SUBMISSION' });

    // PlayerB ties score (300) with MORE stars (24) -> should rank ABOVE PlayerA
    await svc.submitScore(b.sessionToken, {
      runId: 'run_valid_b1',
      score: 300,
      deliveries: 10,
      totalStars: 24,
      durationSec: 75,
      maxCombo: 3,
    });

    // PlayerC has highest score (520) -> Rank #1
    await svc.submitScore(c.sessionToken, {
      runId: 'run_valid_c1',
      score: 520,
      deliveries: 20,
      totalStars: 9,
      durationSec: 120,
      maxCombo: 5,
    });

    const lb = await svc.getLeaderboard({ limit: 10, sessionToken: a.sessionToken });
    expect(lb.entries.map((e: { nickname: string }) => e.nickname)).toEqual(['PlayerC', 'PlayerB', 'PlayerA']);
    expect(lb.entries.map((e: { rank: number }) => e.rank)).toEqual([1, 2, 3]);
    expect(lb.currentPlayer?.nickname).toBe('PlayerA');
    expect(lb.currentPlayer?.rank).toBe(3);

    // Ensure no private fields are leaked
    for (const row of lb.entries) {
      expect('pinHash' in row).toBe(false);
      expect('pinSalt' in row).toBe(false);
      expect('sessionHash' in row).toBe(false);
    }

    // Delete profile removes player from leaderboard and frees nickname
    await expect(svc.deleteProfile(a.sessionToken, '9999')).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    await svc.deleteProfile(a.sessionToken, '1111');
    const lbAfter = await svc.getLeaderboard({ limit: 10 });
    expect(lbAfter.entries.map((e: { nickname: string }) => e.nickname)).toEqual(['PlayerC', 'PlayerB']);
  });

  it('supports Guest Mode cleanly in ProfileApiClient without requiring network or account', async () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    const fakeFetch = (() => {
      throw new Error('Guest mode must not call network on submitScore');
    }) as unknown as typeof fetch;

    const client = new ProfileApiClient({
      baseUrl: 'https://example.invalid',
      storage: fakeStorage,
      fetchImpl: fakeFetch,
    });

    expect(client.hasSeenOnboarding()).toBe(false);
    expect(client.isGuest()).toBe(true);

    client.enterGuestMode();
    expect(client.hasSeenOnboarding()).toBe(true);
    expect(client.isGuest()).toBe(true);
    expect(store.get(PROFILE_SESSION_KEY)).toContain('"mode":"guest"');

    // Submitting score in Guest Mode is a safe no-op returning null
    const res = await client.submitScore({
      runId: 'run_guest_001',
      score: 120,
      deliveries: 6,
      totalStars: 3,
      durationSec: 45,
      maxCombo: 2,
    });
    expect(res).toBeNull();
  });
});
