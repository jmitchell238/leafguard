import { expect, test } from 'vitest';
import { claimGift, dayBefore, defaultGift, giftFrom, giftReady, giftReadyNow, type GiftState } from '../../src/save/dailyGift';
import { readSave } from '../../src/save/migrate';
import { defaultPowerups, fillPowerups } from '../../src/save/powerups';
import { defaultSave } from '../../src/save/types';
import { localDateString } from '../../src/platform/today';

const bag = defaultPowerups();
function claimOn(state: GiftState, date: string): GiftState {
  const claim = claimGift(state, date, bag);
  if (!claim) throw new Error(`not ready on ${date}`);
  return claim.state;
}

test('a new save has a gift ready, and the first claim is one item', () => {
  expect(giftReady(defaultGift(), '2026-03-10')).toBe(true);
  expect(claimGift(defaultGift(), '2026-03-10', bag)?.won).toHaveLength(1);
});

test('not ready again the same day, and never two claims for one date', () => {
  const state = claimOn(defaultGift(), '2026-03-10');
  expect(giftReady(state, '2026-03-10')).toBe(false);
  expect(claimGift(state, '2026-03-10', bag)).toBeNull();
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

test('month and year borders', () => {
  expect(dayBefore('2026-03-01')).toBe('2026-02-28');
  expect(dayBefore('2024-03-01')).toBe('2024-02-29');
  expect(dayBefore('2027-01-01')).toBe('2026-12-31');
  expect(claimGift({ lastClaimDate: '2026-12-31' }, '2027-01-01', bag)).not.toBeNull();
});

test('the local date string is zero padded', () => {
  expect(localDateString(new Date(2026, 0, 5))).toBe('2026-01-05');
});

test('the item lands in the backpack', () => {
  const claim = claimGift(defaultGift(), '2026-03-10', bag)!;
  const id = claim.won[0]!;
  expect(claim.backpack[id]).toBe((bag[id] ?? 0) + 1);
  expect(bag[id]).toBe(1); // the input is not changed
});

test('the backpack has no limit', () => {
  const claim = claimGift(defaultGift(), '2026-03-10', fillPowerups(defaultPowerups(), 50))!;
  expect(claim.backpack[claim.won[0]!]).toBeGreaterThan(50);
});

test('Gift ready now makes it ready again today', () => {
  const claimed = claimOn(claimOn(defaultGift(), '2026-03-10'), '2026-03-11');
  const ready = giftReadyNow(claimed, '2026-03-11');
  expect(giftReady(ready, '2026-03-11')).toBe(true);
  expect(claimGift(ready, '2026-03-11', bag)?.won).toHaveLength(1);
});

test('old saves have no gift claimed yet; saved gifts are kept; broken ones fall back', () => {
  const old = { ...defaultSave() } as Record<string, unknown>;
  delete old.gift;
  const read = readSave(old).save;
  expect(read.gift).toEqual(defaultGift());
  expect(giftReady(read.gift, '2026-03-10')).toBe(true);
  expect(readSave({ ...defaultSave(), gift: { lastClaimDate: '2026-03-10' } }).save.gift).toEqual({ lastClaimDate: '2026-03-10' });
  // An older save that still has a streakDay loads, and the streak is dropped.
  expect(readSave({ ...defaultSave(), gift: { lastClaimDate: '2026-03-10', streakDay: 5 } }).save.gift).toEqual({ lastClaimDate: '2026-03-10' });
  expect(giftFrom({ lastClaimDate: 'soon', streakDay: 99 })).toEqual(defaultGift());
  expect(giftFrom('x')).toEqual(defaultGift());
});
