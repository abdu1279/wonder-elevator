import { describe, expect, it } from 'vitest';
// @ts-expect-error ESM server core module tested directly in Node/Vitest
import { InMemoryProfileStore, ProfileService, getRiyadhDateKey } from '../../server/core.mjs';
import { ProfileApiClient, PROFILE_SESSION_KEY } from './profileApi';

describe('Online Profile (Name-Only + Guest N) & 2-Tab Leaderboard Backend Core', () => {
  it('registers a unique name with a secret random token (no PIN) and rejects duplicate names', async () => {
    const store = new InMemoryProfileStore();
    const svc = new ProfileService(store);

    const created = await svc.register({ nickname: 'بطل_المصعد' });
    expect(created.nickname).toBe('بطل_المصعد');
    expect(created.isGuest).toBe(false);
    expect(created.sessionToken).toBeTruthy();
    expect(created.sessionToken.length).toBeGreaterThanOrEqual(32);

    // Duplicate registration (different casing) fails
    await svc.register({ nickname: 'HeroOne' });
    await expect(svc.register({ nickname: 'heroone' })).rejects.toMatchObject({
      code: 'NICKNAME_TAKEN',
    });

    // Invalid short nickname fails
    await expect(svc.register({ nickname: 'A' })).rejects.toMatchObject({
      code: 'INVALID_NICKNAME',
    });
  });

  it('assigns server-numbered Guests ("Guest 1", "Guest 2", ...) who also appear on the leaderboard', async () => {
    const store = new InMemoryProfileStore();
    const svc = new ProfileService(store);

    const g1 = await svc.registerGuest();
    const g2 = await svc.registerGuest();
    expect(g1.nickname).toBe('Guest 1');
    expect(g1.isGuest).toBe(true);
    expect(g2.nickname).toBe('Guest 2');
    expect(g2.isGuest).toBe(true);

    // Guest submits a score with their device token and appears on leaderboard
    await svc.submitScore(g1.sessionToken, {
      runId: 'run_g1_1',
      score: 180,
      deliveries: 10,
      totalStars: 3,
      durationSec: 60,
      maxCombo: 3,
    });

    const lb = await svc.getLeaderboard({ tab: 'all_time', limit: 10, sessionToken: g1.sessionToken });
    expect(lb.entries[0].nickname).toBe('Guest 1');
    expect(lb.entries[0].score).toBe(180);
    expect(lb.currentPlayer?.rank).toBe(1);
  });

  it('supports changing nickname only when available and deleting profile by device token (no PIN)', async () => {
    const store = new InMemoryProfileStore();
    const svc = new ProfileService(store);

    const p1 = await svc.register({ nickname: 'HeroOne' });
    await svc.register({ nickname: 'HeroTwo' });

    await expect(svc.changeNickname(p1.sessionToken, 'herotwo')).rejects.toMatchObject({
      code: 'NICKNAME_TAKEN',
    });

    const renamed = await svc.changeNickname(p1.sessionToken, 'SuperHero');
    expect(renamed.nickname).toBe('SuperHero');

    // HeroOne is now free again
    const p3 = await svc.register({ nickname: 'HeroOne' });
    expect(p3.nickname).toBe('HeroOne');

    // Delete profile removes player and invalidates token
    await svc.deleteProfile(p1.sessionToken);
    await expect(svc.changeNickname(p1.sessionToken, 'Another')).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    });
  });

  it('validates scores strictly, blocks duplicates, and separates Legends (all_time) vs Today (Asia/Riyadh midnight reset)', async () => {
    const store = new InMemoryProfileStore();
    // 2027-01-01 23:55 Asia/Riyadh = 2027-01-01T20:55:00Z
    let nowMs = Date.parse('2027-01-01T20:55:00Z');
    const svc = new ProfileService(store, () => nowMs);

    const a = await svc.register({ nickname: 'PlayerA' });
    const b = await svc.register({ nickname: 'PlayerB' });

    // Reject arbitrary/impossible score
    await expect(
      svc.submitScore(a.sessionToken, {
        runId: 'run_cheat_1',
        score: 99999,
        deliveries: 2,
        totalStars: 3,
        durationSec: 30,
        maxCombo: 2,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_SCORE' });

    // Reject stars > 180 (60 levels * 3)
    await expect(
      svc.submitScore(a.sessionToken, {
        runId: 'run_cheat_2',
        score: 100,
        deliveries: 5,
        totalStars: 185,
        durationSec: 30,
        maxCombo: 2,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_SCORE' });

    // Valid score on Day 1 (Riyadh 2027-01-01)
    expect(getRiyadhDateKey(nowMs)).toBe('2027-01-01');
    await svc.submitScore(a.sessionToken, {
      runId: 'run_day1_a',
      score: 420,
      deliveries: 20,
      totalStars: 12,
      durationSec: 90,
      maxCombo: 4,
    });

    // Reject duplicate runId
    await expect(
      svc.submitScore(a.sessionToken, {
        runId: 'run_day1_a',
        score: 420,
        deliveries: 20,
        totalStars: 12,
        durationSec: 90,
        maxCombo: 4,
      }),
    ).rejects.toMatchObject({ code: 'DUPLICATE_SUBMISSION' });

    const lbTodayDay1 = await svc.getLeaderboard({ tab: 'today', limit: 10, sessionToken: a.sessionToken });
    expect(lbTodayDay1.entries.map((e: { nickname: string }) => e.nickname)).toEqual(['PlayerA']);
    expect(lbTodayDay1.entries[0].score).toBe(420);

    // Advance 10 minutes -> crosses midnight in Asia/Riyadh (2027-01-02 00:05)
    nowMs = Date.parse('2027-01-01T21:05:00Z');
    expect(getRiyadhDateKey(nowMs)).toBe('2027-01-02');

    // Today's Heroes ("أبطال اليوم") resets cleanly at midnight Riyadh!
    const lbTodayDay2Empty = await svc.getLeaderboard({ tab: 'today', limit: 10, sessionToken: a.sessionToken });
    expect(lbTodayDay2Empty.entries.length).toBe(0);

    // Legends ("الأساطير") still keeps PlayerA's 420 at #1!
    const lbLegends = await svc.getLeaderboard({ tab: 'all_time', limit: 10, sessionToken: a.sessionToken });
    expect(lbLegends.entries[0].nickname).toBe('PlayerA');
    expect(lbLegends.entries[0].score).toBe(420);

    // PlayerB scores 250 on Day 2 -> #1 on Today's Heroes, #2 on Legends
    await svc.submitScore(b.sessionToken, {
      runId: 'run_day2_b',
      score: 250,
      deliveries: 14,
      totalStars: 6,
      durationSec: 70,
      maxCombo: 3,
    });

    const lbTodayDay2 = await svc.getLeaderboard({ tab: 'today', limit: 10, sessionToken: b.sessionToken });
    expect(lbTodayDay2.entries.map((e: { nickname: string }) => e.nickname)).toEqual(['PlayerB']);
    expect(lbTodayDay2.currentPlayer?.rank).toBe(1);

    const lbLegendsAfter = await svc.getLeaderboard({ tab: 'all_time', limit: 10, sessionToken: b.sessionToken });
    expect(lbLegendsAfter.entries.map((e: { nickname: string }) => e.nickname)).toEqual(['PlayerA', 'PlayerB']);
    expect(lbLegendsAfter.currentPlayer?.rank).toBe(2);
  });

  it('supports offline guest fallback cleanly in ProfileApiClient without requiring network', async () => {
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
      throw new Error('Offline guest mode must not call network on submitScore');
    }) as unknown as typeof fetch;

    const client = new ProfileApiClient({
      baseUrl: 'https://example.invalid',
      storage: fakeStorage,
      fetchImpl: fakeFetch,
    });

    expect(client.hasSeenOnboarding()).toBe(false);
    expect(client.isGuest()).toBe(true);

    client.enterOfflineGuestMode();
    expect(client.hasSeenOnboarding()).toBe(true);
    expect(client.isGuest()).toBe(true);
    expect(store.get(PROFILE_SESSION_KEY)).toContain('"mode":"offline_guest"');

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
