import { expect, test } from 'vitest';
import { powerupsData } from '../../src/data/powerups';
import { claimGift, dayBefore, defaultGift, giftFrom, giftItemFor, giftReady, giftReadyNow, type GiftState } from '../../src/save/dailyGift';

test('dayBefore handles leap years, month and year borders', () => {
  expect(dayBefore('2024-03-01')).toBe('2024-02-29');
  expect(dayBefore('2025-03-01')).toBe('2025-02-28');
  expect(dayBefore('2027-01-01')).toBe('2026-12-31');
  expect(dayBefore('2026-05-01')).toBe('2026-04-30');
  expect(dayBefore('2026-12-18')).toBe('2026-12-17');
});

test('every claim is exactly one item and adds one to the backpack, whatever the gap', () => {
  let state: GiftState = defaultGift();
  let pack: Record<string, number> = {};
  for (const date of ['2026-12-28', '2026-12-29', '2027-01-05', '2027-06-01']) {
    const claim = claimGift(state, date, pack)!;
    expect(claim.won).toHaveLength(1);
    state = claim.state;
    pack = claim.backpack;
  }
  expect(Object.values(pack).reduce((s, n) => s + n, 0)).toBe(4);
});

test('the claim does not change the backpack it was given', () => {
  const pack = { snail_shell: 1 };
  claimGift(defaultGift(), '2026-12-18', pack);
  expect(pack).toEqual({ snail_shell: 1 });
});

test('the same day is never ready twice, a clock going backwards is not ready, a new day is', () => {
  const state: GiftState = { lastClaimDate: '2026-12-18' };
  expect(giftReady(state, '2026-12-18')).toBe(false);
  expect(giftReady(state, '2026-12-17')).toBe(false);
  expect(giftReady(state, '2026-12-19')).toBe(true);
  expect(claimGift(state, '2026-12-18', {})).toBeNull();
  expect(giftReady(defaultGift(), '2000-01-01')).toBe(true);
});

test('stored gifts that are broken fall back; an old streakDay is ignored', () => {
  expect(giftFrom({ lastClaimDate: '2026-12-18' })).toEqual({ lastClaimDate: '2026-12-18' });
  expect(giftFrom({ lastClaimDate: '2026-12-18', streakDay: 3 })).toEqual({ lastClaimDate: '2026-12-18' });
  expect(giftFrom({ lastClaimDate: 'yesterday', streakDay: 3 })).toEqual(defaultGift());
  expect(giftFrom({ lastClaimDate: 20261218 })).toEqual(defaultGift());
  for (const raw of [null, undefined, 5, 'x', [], [1]]) expect(giftFrom(raw)).toEqual(defaultGift());
});

test('the pick is the same for the same date and player, every time', () => {
  for (const date of ['2026-12-18', '2027-02-03']) {
    expect(giftItemFor(date, 'p1')).toBe(giftItemFor(date, 'p1'));
    expect(claimGift(defaultGift(), date, {}, 'p2')!.won).toEqual([giftItemFor(date, 'p2')]);
  }
  expect(claimGift(defaultGift(), '2026-12-18', {})!.won).toEqual([giftItemFor('2026-12-18', 'p1')]);
});

test('over many dates every power-up shows up, and only real power-ups', () => {
  const ids = powerupsData.items.map((item) => item.id);
  const dates: string[] = [];
  for (let d = 1; d <= 60; d++) dates.push(`2027-${d <= 30 ? '04' : '05'}-${String(d <= 30 ? d : d - 30).padStart(2, '0')}`);
  const picks = new Set(dates.map((date) => giftItemFor(date, 'p1')));
  expect(picks.size).toBe(ids.length);
  for (const id of picks) expect(ids).toContain(id);
});

test('two players can get different items on the same day', () => {
  const differ = Array.from({ length: 30 }, (_, n) => `2027-03-${String(n + 1).padStart(2, '0')}`).filter((date) => giftItemFor(date, 'p1') !== giftItemFor(date, 'p2'));
  expect(differ.length).toBeGreaterThan(10);
});

test('Gift ready now: a fresh save stays fresh, a claimed one is ready again', () => {
  expect(giftReadyNow(defaultGift(), '2026-12-18')).toEqual(defaultGift());
  const again = giftReadyNow({ lastClaimDate: '2026-12-18' }, '2026-12-18');
  expect(again).toEqual({ lastClaimDate: '2026-12-17' });
  expect(giftReady(again, '2026-12-18')).toBe(true);
});
