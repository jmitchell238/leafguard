import { expect, test } from 'vitest';
import { dailyGiftData } from '../../src/data/dailyGift';
import { GIFT_DAYS, claimGift, dayBefore, defaultGift, giftDayFor, giftFrom, giftReady, giftReadyNow, type GiftState } from '../../src/save/dailyGift';

test('dayBefore handles leap years, month and year borders', () => {
  expect(dayBefore('2024-03-01')).toBe('2024-02-29');
  expect(dayBefore('2025-03-01')).toBe('2025-02-28');
  expect(dayBefore('2027-01-01')).toBe('2026-12-31');
  expect(dayBefore('2026-05-01')).toBe('2026-04-30');
  expect(dayBefore('2026-12-18')).toBe('2026-12-17');
});

test('a full week of daily claims pays each day in turn, then starts over', () => {
  let state: GiftState = defaultGift();
  let pack = {};
  const dates = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'];
  const days: number[] = [];
  dates.forEach((date) => {
    const claim = claimGift(state, date, pack)!;
    expect(claim).not.toBeNull();
    const expected = dailyGiftData.days[claim.day - 1]!.rewards.reduce((n, r) => n + r.count, 0);
    expect(claim.won).toHaveLength(expected);
    days.push(claim.day);
    state = claim.state;
    pack = claim.backpack;
  });
  expect(days).toEqual([1, 2, 3, 4, 5, 6, 7, 1]);
  const total = Object.values(pack as Record<string, number>).reduce((s, n) => s + n, 0);
  const week = dailyGiftData.days.reduce((s, d) => s + d.rewards.reduce((n, r) => n + r.count, 0), 0);
  expect(total).toBe(week + dailyGiftData.days[0]!.rewards.reduce((n, r) => n + r.count, 0));
});

test('skipping a day, or a long gap, goes back to day 1 and a claim never loses items', () => {
  const state: GiftState = { lastClaimDate: '2026-12-10', streakDay: 5 };
  expect(giftDayFor(state, '2026-12-11')).toBe(6);
  expect(giftDayFor(state, '2026-12-12')).toBe(1);
  expect(giftDayFor(state, '2027-06-01')).toBe(1);
  const claim = claimGift(state, '2026-12-14', { snail_shell: 3 })!;
  expect(claim.day).toBe(1);
  expect(claim.backpack.snail_shell).toBeGreaterThanOrEqual(3);
  expect(claim.state).toEqual({ lastClaimDate: '2026-12-14', streakDay: 1 });
});

test('the claim does not change the backpack it was given', () => {
  const pack = { snail_shell: 1 };
  claimGift(defaultGift(), '2026-12-18', pack);
  expect(pack).toEqual({ snail_shell: 1 });
});

test('the same day is never ready twice, a clock going backwards is not ready, a new day is', () => {
  const state: GiftState = { lastClaimDate: '2026-12-18', streakDay: 2 };
  expect(giftReady(state, '2026-12-18')).toBe(false);
  expect(giftReady(state, '2026-12-17')).toBe(false);
  expect(giftReady(state, '2026-12-19')).toBe(true);
  expect(claimGift(state, '2026-12-18', {})).toBeNull();
  expect(giftReady(defaultGift(), '2000-01-01')).toBe(true);
});

test('stored gifts that are broken fall back piece by piece', () => {
  expect(giftFrom({ lastClaimDate: '2026-12-18', streakDay: 3 })).toEqual({ lastClaimDate: '2026-12-18', streakDay: 3 });
  expect(giftFrom({ lastClaimDate: 'yesterday', streakDay: 3 })).toEqual({ lastClaimDate: null, streakDay: 3 });
  expect(giftFrom({ lastClaimDate: '2026-12-18', streakDay: 0 })).toEqual({ lastClaimDate: '2026-12-18', streakDay: 1 });
  expect(giftFrom({ lastClaimDate: '2026-12-18', streakDay: GIFT_DAYS + 1 }).streakDay).toBe(1);
  expect(giftFrom({ lastClaimDate: '2026-12-18', streakDay: 2.5 }).streakDay).toBe(1);
  expect(giftFrom({ lastClaimDate: 20261218, streakDay: '3' })).toEqual(defaultGift());
  for (const raw of [null, undefined, 5, 'x', [], [1]]) expect(giftFrom(raw)).toEqual(defaultGift());
});

test('Gift ready now: a fresh save stays fresh, a claimed one is ready again with its streak kept', () => {
  expect(giftReadyNow(defaultGift(), '2026-12-18')).toEqual(defaultGift());
  const again = giftReadyNow({ lastClaimDate: '2026-12-18', streakDay: 4 }, '2026-12-18');
  expect(again).toEqual({ lastClaimDate: '2026-12-17', streakDay: 4 });
  expect(giftReady(again, '2026-12-18')).toBe(true);
  expect(giftDayFor(again, '2026-12-18')).toBe(5);
});
