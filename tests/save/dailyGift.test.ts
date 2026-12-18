import { expect, test } from 'vitest';
import { dailyGiftData, validateDailyGift } from '../../src/data/dailyGift';
import { powerupsData } from '../../src/data/powerups';
import { claimGift, dayBefore, defaultGift, giftFrom, giftReady, giftReadyNow, type GiftState } from '../../src/save/dailyGift';
import { readSave } from '../../src/save/migrate';
import { defaultPowerups, fullPowerups } from '../../src/save/powerups';
import { defaultSave } from '../../src/save/types';
import { localDateString } from '../../src/platform/today';

const bag = defaultPowerups();
function claimOn(state: GiftState, date: string): GiftState {
  const claim = claimGift(state, date, bag);
  if (!claim) throw new Error(`not ready on ${date}`);
  return claim.state;
}

test('a new save has a gift ready, and the first claim is day 1', () => {
  expect(giftReady(defaultGift(), '2026-03-10')).toBe(true);
  expect(claimGift(defaultGift(), '2026-03-10', bag)?.day).toBe(1);
});

test('not ready again the same day, and never two claims for one date', () => {
  const state = claimOn(defaultGift(), '2026-03-10');
  expect(giftReady(state, '2026-03-10')).toBe(false);
  expect(claimGift(state, '2026-03-10', bag)).toBeNull();
});

test('consecutive days advance the streak', () => {
  let state = claimOn(defaultGift(), '2026-03-10');
  state = claimOn(state, '2026-03-11');
  expect(state.streakDay).toBe(2);
  state = claimOn(state, '2026-03-12');
  expect(state.streakDay).toBe(3);
});

test('a missed day restarts at day 1', () => {
  let state = claimOn(defaultGift(), '2026-03-10');
  state = claimOn(state, '2026-03-11');
  state = claimOn(state, '2026-03-13');
  expect(state.streakDay).toBe(1);
});

test('after day 7 it wraps to day 1', () => {
  let state = defaultGift();
  for (let d = 1; d <= 8; d++) {
    state = claimOn(state, `2026-03-${String(d).padStart(2, '0')}`);
    expect(state.streakDay).toBe(d <= 7 ? d : 1);
  }
});

test('a clock set backwards gives nothing until the date passes the last claim', () => {
  const state = claimOn(defaultGift(), '2026-03-10');
  expect(giftReady(state, '2026-03-09')).toBe(false);
  expect(claimGift(state, '2026-03-01', bag)).toBeNull();
  expect(giftReady(state, '2026-03-11')).toBe(true);
  // Going back and forth cannot farm: one claim per date.
  const next = claimOn(state, '2026-03-11');
  expect(giftReady(next, '2026-03-10')).toBe(false);
});

test('month and year borders count as consecutive', () => {
  expect(dayBefore('2026-03-01')).toBe('2026-02-28');
  expect(dayBefore('2024-03-01')).toBe('2024-02-29');
  expect(dayBefore('2027-01-01')).toBe('2026-12-31');
  const eve = { lastClaimDate: '2026-12-31', streakDay: 4 };
  expect(claimGift(eve, '2027-01-01', bag)?.day).toBe(5);
  expect(claimGift({ lastClaimDate: '2026-02-28', streakDay: 2 }, '2026-03-01', bag)?.day).toBe(3);
});

test('the local date string is zero padded', () => {
  expect(localDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
});

test('rewards follow the data and land in the backpack', () => {
  const day3 = claimGift({ lastClaimDate: '2026-03-09', streakDay: 2 }, '2026-03-10', bag)!;
  expect(day3.day).toBe(3);
  expect(day3.won).toEqual(['snail_shell', 'seed_rain']);
  expect(day3.backpack.snail_shell).toBe(2);
  expect(day3.backpack.seed_rain).toBe(2);
  expect(bag.snail_shell).toBe(1); // the input is not changed
  const day7 = claimGift({ lastClaimDate: '2026-03-09', streakDay: 6 }, '2026-03-10', bag)!;
  expect(day7.won).toEqual(['golden_acorn', 'leaf_storm']);
});

test('the backpack cap holds; extra is lost', () => {
  const claim = claimGift(defaultGift(), '2026-03-10', fullPowerups())!;
  expect(claim.backpack.seed_rain).toBe(powerupsData.cap);
});

test('Gift ready now makes it ready again today and keeps the streak going', () => {
  const claimed = claimOn(claimOn(defaultGift(), '2026-03-10'), '2026-03-11');
  const ready = giftReadyNow(claimed, '2026-03-11');
  expect(giftReady(ready, '2026-03-11')).toBe(true);
  expect(claimGift(ready, '2026-03-11', bag)?.day).toBe(3);
});

test('old saves have no gift claimed yet; saved gifts are kept; broken ones fall back', () => {
  const old = { ...defaultSave() } as Record<string, unknown>;
  delete old.gift;
  const read = readSave(old).save;
  expect(read.gift).toEqual(defaultGift());
  expect(giftReady(read.gift, '2026-03-10')).toBe(true);
  expect(readSave({ ...defaultSave(), gift: { lastClaimDate: '2026-03-10', streakDay: 5 } }).save.gift).toEqual({ lastClaimDate: '2026-03-10', streakDay: 5 });
  expect(giftFrom({ lastClaimDate: 'soon', streakDay: 99 })).toEqual(defaultGift());
  expect(giftFrom('x')).toEqual(defaultGift());
});

test('the gift data has seven days of real power-ups', () => {
  expect(dailyGiftData.days).toHaveLength(7);
  expect(() => validateDailyGift({ days: dailyGiftData.days.slice(0, 6) })).toThrow('data/dailyGift.json');
  const bad = { days: dailyGiftData.days.map((d, n) => (n === 0 ? { rewards: [{ id: 'nope', count: 1 }] } : d)) };
  expect(() => validateDailyGift(bad)).toThrow('nope');
});
