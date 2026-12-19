import { expect, test } from 'vitest';
import { DECOR_CUES, DECOR_ICONS, DECOR_WIGGLES, decorationsData, validateDecorations } from '../../src/data/decorations';
import {
  buy,
  canBuy,
  clampSpot,
  decorFrom,
  defaultDecor,
  giveStars,
  isPlaced,
  owns,
  place,
  placedIn,
  putAway,
  starsEarned,
  wallet,
} from '../../src/save/decor';
import { readSave } from '../../src/save/migrate';
import { createSaveStore, type BlobStore } from '../../src/save/saveStore';
import { defaultSave, type SaveData } from '../../src/save/types';

const defs = decorationsData.decorations;
const area = decorationsData.area;
const cheap = defs.reduce((a, b) => (b.price < a.price ? b : a));

function withStars(count: number): SaveData {
  // enough maps at 3 stars to reach `count` (rest at 1)
  const best: SaveData['best'] = {};
  let left = count;
  for (let n = 0; left > 0; n++) {
    const give = Math.min(3, left) as 1 | 2 | 3;
    best[`m${n}`] = give;
    left -= give;
  }
  return { ...defaultSave(), best };
}

test('the data is valid: ids unique, art named after the id, default spots inside the area, 12 decorations', () => {
  expect(defs.length).toBeGreaterThanOrEqual(12);
  expect(new Set(defs.map((d) => d.id)).size).toBe(defs.length);
  for (const def of defs) {
    expect(def.art).toBe(`decor/${def.id}.png`);
    expect(def.defaultSpot.x).toBeGreaterThanOrEqual(area.left);
    expect(def.defaultSpot.x).toBeLessThanOrEqual(area.right);
    expect(def.defaultSpot.y).toBeGreaterThanOrEqual(area.top);
    expect(def.defaultSpot.y).toBeLessThanOrEqual(area.bottom);
    expect(def.price).toBeGreaterThan(0);
    expect(DECOR_ICONS).toContain(def.icon);
    expect(DECOR_WIGGLES).toContain(def.wiggle);
    expect(DECOR_CUES).toContain(def.cue);
  }
});

test('the validator rejects duplicates, a wrong art name and a spot outside the area', () => {
  const one = { ...defs[0]! };
  const base = { area, decorations: [one] };
  expect(() => validateDecorations(base)).not.toThrow();
  expect(() => validateDecorations({ area, decorations: [one, one] })).toThrow(/Duplicate/);
  expect(() => validateDecorations({ area, decorations: [{ ...one, art: 'decor/other.png' }] })).toThrow(/art/);
  expect(() => validateDecorations({ area, decorations: [{ ...one, defaultSpot: { x: -5000, y: 0 } }] })).toThrow(/outside/);
  expect(() => validateDecorations({ area: { ...area, left: area.right }, decorations: [one] })).toThrow();
});

test('a new save has an empty treehouse and an empty wallet', () => {
  const save = defaultSave();
  expect(save.decor).toEqual({ owned: [], placed: {}, spent: 0, bonus: 0 });
  expect(wallet(save)).toBe(0);
});

test('migration: an old save with no decor gets an empty one; broken decor is cleaned', () => {
  const old = { ...defaultSave() } as Record<string, unknown>;
  delete old.decor;
  expect(readSave(old).save.decor).toEqual(defaultDecor());
  expect(readSave({ ...defaultSave(), decor: 'junk' }).save.decor).toEqual(defaultDecor());
  const messy = decorFrom({ owned: [cheap.id, cheap.id, 'nope', 7], placed: { [cheap.id]: { x: 99999, y: -5 }, nope: { x: 1, y: 1 }, [defs[1]!.id]: { x: 5, y: 5 } }, spent: -3, bonus: 'x' });
  expect(messy.owned).toEqual([cheap.id]);
  expect(messy.placed).toEqual({ [cheap.id]: { x: area.right, y: area.top } });
  expect(messy.spent).toBe(0);
  expect(messy.bonus).toBe(0);
  const kept = readSave({ ...defaultSave(), decor: { owned: [cheap.id], placed: { [cheap.id]: { x: 500, y: 500 } }, spent: 2, bonus: 1 } }).save.decor;
  expect(kept).toEqual({ owned: [cheap.id], placed: { [cheap.id]: { x: 500, y: 500 } }, spent: 2, bonus: 1 });
});

test('stars earned: best stars plus 1 per Daily Surprise sticker (other stickers do not count)', () => {
  const save: SaveData = { ...withStars(7), stickers: { 'daily-2026-12-18': 'x', 'daily-2026-12-19': 'y', 'first-pop': 'z' } };
  expect(starsEarned(save)).toBe(9);
  expect(wallet(save)).toBe(9);
});

test('wallet = earned + gifted - spent, never below zero', () => {
  let save = withStars(10);
  save = giveStars(save, 5);
  expect(wallet(save)).toBe(15);
  expect(wallet({ ...save, decor: { ...save.decor, spent: 99 } })).toBe(0);
  expect(giveStars(save, -4)).toEqual(save);
});

test('buying spends the wallet but not the star record, and places it at its default spot', () => {
  const save = withStars(10);
  const next = buy(save, cheap.id);
  expect(owns(next, cheap.id)).toBe(true);
  expect(next.decor.placed[cheap.id]).toEqual(cheap.defaultSpot);
  expect(wallet(next)).toBe(10 - cheap.price);
  expect(next.best).toEqual(save.best);
  expect(starsEarned(next)).toBe(10);
  expect(save.decor.owned).toEqual([]);
});

test('cannot buy when too poor, an unknown id, or something already owned', () => {
  const poor = withStars(cheap.price - 1);
  expect(canBuy(poor, cheap.id)).toBe(false);
  expect(buy(poor, cheap.id)).toBe(poor);
  const rich = withStars(30);
  expect(canBuy(rich, 'nope')).toBe(false);
  expect(buy(rich, 'nope')).toBe(rich);
  const once = buy(rich, cheap.id);
  expect(canBuy(once, cheap.id)).toBe(false);
  expect(buy(once, cheap.id)).toBe(once);
  const exact = withStars(cheap.price);
  expect(canBuy(exact, cheap.id)).toBe(true);
  expect(wallet(buy(exact, cheap.id))).toBe(0);
});

test('place clamps to the allowed area and only works for owned decorations', () => {
  const save = buy(withStars(30), cheap.id);
  const moved = place(save, cheap.id, 400, 300);
  expect(moved.decor.placed[cheap.id]).toEqual({ x: 400, y: 300 });
  expect(place(save, cheap.id, -9999, 9999).decor.placed[cheap.id]).toEqual({ x: area.left, y: area.bottom });
  expect(place(save, cheap.id, 9999, -9999).decor.placed[cheap.id]).toEqual({ x: area.right, y: area.top });
  expect(place(save, cheap.id, Number.NaN, 400).decor.placed[cheap.id]!.x).toBe(area.left);
  const other = defs.find((d) => d.id !== cheap.id)!;
  expect(place(save, other.id, 400, 300)).toBe(save);
  expect(clampSpot(100, 100)).toEqual({ x: 100, y: 100 });
});

test('putting away keeps it owned and takes nothing from the wallet; placing it again is free', () => {
  const bought = buy(withStars(30), cheap.id);
  const away = putAway(bought, cheap.id);
  expect(owns(away, cheap.id)).toBe(true);
  expect(isPlaced(away, cheap.id)).toBe(false);
  expect(wallet(away)).toBe(wallet(bought));
  expect(putAway(away, cheap.id)).toBe(away);
  const back = place(away, cheap.id, 700, 400);
  expect(isPlaced(back, cheap.id)).toBe(true);
  expect(wallet(back)).toBe(wallet(bought));
});

test('placedIn lists a layer in shelf order, only what is placed', () => {
  let save = withStars(60);
  for (const def of defs) save = buy(save, def.id);
  const gone = defs.find((d) => d.layer === 'front')!;
  save = putAway(save, gone.id);
  const front = placedIn(save, 'front').map((d) => d.id);
  const back = placedIn(save, 'back').map((d) => d.id);
  expect(front).not.toContain(gone.id);
  expect(front.length + back.length).toBe(defs.length - 1);
  expect(back.length).toBeGreaterThan(0);
});

function memory(): BlobStore & { data: Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return { data, get: async (key) => data.get(key), set: async (key, value) => void data.set(key, structuredClone(value)) };
}

test('each player has their own treehouse and wallet', async () => {
  const blobs = memory();
  const clock = { now: () => Date.now(), later: (run: () => void) => run() };
  const store = createSaveStore(null, blobs, { ...clock, now: () => 1e9 });
  await store.load();
  const first = buy(withStars(20), cheap.id);
  store.save(first);
  await store.idle();
  await store.addPlayer();
  const second = await store.switchTo('p2');
  expect(second.decor).toEqual(defaultDecor());
  expect(wallet(second)).toBe(0);
  const giftedP2 = giveStars(second, 3);
  store.save(giftedP2);
  await store.idle();
  const backToFirst = await store.switchTo('p1');
  expect(backToFirst.decor.owned).toEqual([cheap.id]);
  expect(backToFirst.decor.bonus).toBe(0);
  const p2Again = await store.switchTo('p2');
  expect(p2Again.decor.bonus).toBe(3);
  expect(p2Again.decor.owned).toEqual([]);
});
