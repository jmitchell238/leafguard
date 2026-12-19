import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { powerupsData } from '../../src/data/powerups';
import { STICKER_PAGES, stickersData, validateStickers, type StickerDef } from '../../src/data/stickers';
import { readSave } from '../../src/save/migrate';
import {
  allStickers,
  countEarned,
  earnStickers,
  factsFromEvents,
  isGold,
  onPage,
  stickersFrom,
  tiltFor,
  winFacts,
  type EventContext,
  type StickerFact,
} from '../../src/save/stickers';
import { defaultSave } from '../../src/save/types';

const data = loadGameData();
const DAY = '2026-12-18';
const ctx: EventContext = {
  isBoss: (id) => data.enemiesById.get(id)?.boss !== undefined,
  towerIdOf: (uid) => (uid === 1 ? 'acorn_squirrel' : uid === 2 ? 'honey_bee' : undefined),
};
const earn = (facts: StickerFact[], book = {}) => earnStickers(book, facts, DAY);

test('the sticker data is valid and its pages are all used or reserved', () => {
  expect(stickersData.stickers.length).toBeGreaterThan(40);
  expect(STICKER_PAGES).toContain('special');
  expect(onPage('special')).toEqual([]);
  for (const page of STICKER_PAGES.filter((p) => p !== 'special')) expect(onPage(page).length).toBeGreaterThan(0);
  expect(() => validateStickers({ pages: [], stickers: [...stickersData.stickers, stickersData.stickers[0]] })).toThrow();
});

test('every sticker points at real game data and existing art', () => {
  const maps = new Set(data.maps.map((m) => m.id));
  for (const def of stickersData.stickers) {
    const rule = def.rule;
    if (rule.kind === 'popped') {
      expect(data.enemiesById.get(rule.enemy)?.boss).toBeUndefined();
      expect(def.art).toBe(`gloop/${rule.enemy}/idle_00`);
    }
    if (rule.kind === 'boss') {
      expect(data.enemiesById.get(rule.enemy)?.boss).toBeDefined();
      expect(def.art).toBe(`boss/${rule.enemy}`);
    }
    if (rule.kind === 'win' || rule.kind === 'threeStars') {
      expect(maps.has(rule.map)).toBe(true);
      expect(def.art).toBe(`ui/map_${rule.map}`);
    }
    if (rule.kind === 'placed' || rule.kind === 'tier3') {
      expect(data.towersById.has(rule.tower)).toBe(true);
      expect(def.art).toBe(`friend/${rule.tower}/base/idle_00`);
    }
    if (rule.kind === 'used') {
      expect(powerupsData.items.some((i) => i.id === rule.powerup)).toBe(true);
      expect(def.art).toBe(`ui/powerup_${rule.powerup}`);
    }
  }
});

test('every enemy, boss, map, friend and power-up has its sticker', () => {
  const rules = stickersData.stickers.map((d) => JSON.stringify(d.rule));
  for (const e of data.enemies) expect(rules).toContain(JSON.stringify({ kind: e.boss ? 'boss' : 'popped', enemy: e.id }));
  for (const m of data.maps) {
    expect(rules).toContain(JSON.stringify({ kind: 'win', map: m.id }));
    expect(rules).toContain(JSON.stringify({ kind: 'threeStars', map: m.id }));
  }
  for (const t of data.towers) {
    expect(rules).toContain(JSON.stringify({ kind: 'placed', tower: t.id }));
    expect(rules).toContain(JSON.stringify({ kind: 'tier3', tower: t.id }));
  }
  for (const i of powerupsData.items) expect(rules).toContain(JSON.stringify({ kind: 'used', powerup: i.id }));
});

test('popping a gloop earns its sticker once; a boss pop earns the boss sticker, not a gloop one', () => {
  const gloop = earn([{ type: 'popped', enemyId: 'berry' }]);
  expect(gloop.fresh.map((d) => d.id)).toEqual(['gloop_berry']);
  expect(gloop.book).toEqual({ gloop_berry: DAY });
  expect(earn([{ type: 'popped', enemyId: 'berry' }], gloop.book).fresh).toEqual([]);
  const events = [{ type: 'enemyPopped', enemyId: 'big_berry' }, { type: 'enemyPopped', enemyId: 'lime' }];
  const facts = factsFromEvents(events, ctx);
  expect(facts).toEqual([{ type: 'boss', enemyId: 'big_berry' }, { type: 'popped', enemyId: 'lime' }]);
  expect(earn(facts).fresh.map((d) => d.id)).toEqual(['gloop_lime', 'boss_big_berry']);
});

test('placing a friend and a tier-3 upgrade earn the friend and gold friend stickers', () => {
  const placed = factsFromEvents([{ type: 'towerPlaced', towerUid: 1 }, { type: 'towerPlaced', towerUid: 99 }], ctx);
  expect(earn(placed).fresh.map((d) => d.id)).toEqual(['friend_acorn_squirrel']);
  const tier2 = factsFromEvents([{ type: 'towerUpgraded', towerUid: 2, tier: 2 }], ctx);
  expect(tier2).toEqual([]);
  const tier3 = factsFromEvents([{ type: 'towerUpgraded', towerUid: 2, tier: 3 }], ctx);
  const got = earn(tier3).fresh;
  expect(got.map((d) => d.id)).toEqual(['friend3_honey_bee']);
  expect(isGold(got[0]!)).toBe(true);
});

test('using a power-up earns its item sticker', () => {
  const facts = factsFromEvents([{ type: 'powerupUsed', powerupId: 'seed_rain' }, { type: 'towerFired' }], ctx);
  expect(earn(facts).fresh.map((d) => d.id)).toEqual(['item_seed_rain']);
});

test('winning a map earns its sticker; 3 stars also earns the gold one', () => {
  const one = earn(winFacts('meadow', 1)).fresh.map((d) => d.id);
  expect(one).toEqual(['map_meadow']);
  const three = earn(winFacts('meadow', 3));
  expect(three.fresh.map((d) => d.id)).toEqual(['map_meadow', 'map3_meadow']);
  // a later 3-star win only adds the gold one
  const later = earn(winFacts('meadow', 3), earn(winFacts('meadow', 1)).book);
  expect(later.fresh.map((d) => d.id)).toEqual(['map3_meadow']);
  expect(isGold(later.fresh[0]!)).toBe(true);
});

test('no duplicates: the same facts twice, and earlier stickers keep their first date', () => {
  const facts: StickerFact[] = [{ type: 'popped', enemyId: 'berry' }, { type: 'popped', enemyId: 'berry' }];
  const first = earnStickers({}, facts, '2026-01-01');
  expect(first.fresh).toHaveLength(1);
  const second = earnStickers(first.book, facts, '2026-02-02');
  expect(second.fresh).toEqual([]);
  expect(second.book).toBe(first.book);
  expect(second.book.gloop_berry).toBe('2026-01-01');
  expect(earnStickers({}, [], DAY).fresh).toEqual([]);
});

test('migration: a missing or broken book is empty, a good one is kept, unknown ids drop', () => {
  expect(defaultSave().stickers).toEqual({});
  expect(stickersFrom(undefined)).toEqual({});
  expect(stickersFrom('x')).toEqual({});
  expect(stickersFrom([1])).toEqual({});
  expect(stickersFrom({ gloop_berry: DAY, gloop_lime: 5, nope: DAY, boss_big_berry: '' })).toEqual({ gloop_berry: DAY });
  const { stickers: _s, ...old } = defaultSave();
  expect(readSave(old).save.stickers).toEqual({});
  expect(readSave({ ...old, stickers: { gloop_berry: DAY } }).save.stickers).toEqual({ gloop_berry: DAY });
});

test('counts, all-stickers and tilt', () => {
  const all = allStickers({ gloop_berry: '2020-01-01' }, DAY);
  expect(all.gloop_berry).toBe('2020-01-01');
  expect(countEarned(all)).toEqual({ earned: stickersData.stickers.length, total: stickersData.stickers.length });
  expect(countEarned({})).toEqual({ earned: 0, total: stickersData.stickers.length });
  const tilts = stickersData.stickers.map((d: StickerDef) => tiltFor(d.id));
  for (const t of tilts) expect(Math.abs(t)).toBeLessThanOrEqual(6);
  expect(tiltFor('gloop_berry')).toBe(tiltFor('gloop_berry'));
  expect(new Set(tilts).size).toBeGreaterThan(5);
});
