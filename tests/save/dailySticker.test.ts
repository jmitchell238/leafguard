import { expect, test } from 'vitest';
import { dailyMapConfig } from '../../src/data/dailyMap';
import { stickersData } from '../../src/data/stickers';
import { PER_PAGE, bookPages } from '../../src/render/ui/bookLayout';
import { addDays } from '../../src/platform/today';
import {
  DAILY_ART,
  dailyStickerDef,
  dailyStickersIn,
  isDailyStickerId,
  parseDailyArt,
  stickerDefsFor,
  winStickerDefs,
} from '../../src/save/dailySticker';
import { DAILY_OFFSET_KEY, MAX_DAILY_OFFSET, dailyDateFor, loadDailyOffset, saveDailyOffset } from '../../src/save/dailyOffset';
import { readSave } from '../../src/save/migrate';
import { countEarned, earnStickers, stickersFrom, winFacts } from '../../src/save/stickers';
import { defaultSave } from '../../src/save/types';
import { dailyMapId } from '../../src/sim/dailyMap';

const DAY = '2026-12-18';

test('a surprise sticker is dated, on the special page, and spoken as "Surprise sticker"', () => {
  const def = dailyStickerDef(DAY);
  expect(def.id).toBe('daily-2026-12-18');
  expect(def.page).toBe('special');
  expect(def.name).toBe('Surprise sticker');
  expect(def.rule).toEqual({ kind: 'win', map: dailyMapId(DAY) });
  expect(isDailyStickerId(def.id)).toBe(true);
  expect(isDailyStickerId('map_meadow')).toBe(false);
  // The art is a recipe chosen by the date: the theme's gloop, its color and a sun, moon or flower.
  const art = parseDailyArt(def.art)!;
  expect(def.art.startsWith(DAILY_ART)).toBe(true);
  expect(dailyMapConfig.themes.map((t) => t.gloop)).toContain(art.gloop);
  expect(['sun', 'moon', 'flower']).toContain(art.motif);
  expect(dailyStickerDef(DAY)).toEqual(def);
  const motifs = new Set(Array.from({ length: 60 }, (_, n) => parseDailyArt(dailyStickerDef(addDays(DAY, n)).art)!.motif));
  expect(motifs.size).toBe(3);
});

test('the art recipe is read back, and nonsense is refused', () => {
  expect(parseDailyArt('daily:lime:#ffe27a:sun')).toEqual({ gloop: 'lime', color: '#ffe27a', motif: 'sun' });
  expect(parseDailyArt('ui/star_on')).toBeNull();
  expect(parseDailyArt('daily:lime:red:sun')).toBeNull();
  expect(parseDailyArt('daily:lime:#ffe27a:cloud')).toBeNull();
  expect(parseDailyArt('daily:')).toBeNull();
});

test('winning today\'s Daily Surprise earns its sticker once, dated today', () => {
  const win = winFacts(dailyMapId(DAY), 2);
  const first = earnStickers({}, win, DAY, winStickerDefs(dailyMapId(DAY), DAY));
  expect(first.fresh.map((def) => def.id)).toEqual(['daily-2026-12-18']);
  expect(first.book).toEqual({ 'daily-2026-12-18': DAY });
  const again = earnStickers(first.book, win, DAY, winStickerDefs(dailyMapId(DAY), DAY));
  expect(again.fresh).toEqual([]);
  expect(again.book).toBe(first.book);
});

test('the prize is for today or an earlier day, never a preview of a later day, and never from another map', () => {
  const tomorrow = addDays(DAY, 1);
  expect(winStickerDefs(dailyMapId(tomorrow), DAY).some((def) => def.id === dailyMapId(tomorrow))).toBe(false);
  const preview = earnStickers({}, winFacts(dailyMapId(tomorrow), 3), DAY, winStickerDefs(dailyMapId(tomorrow), DAY));
  expect(preview.fresh).toEqual([]);
  expect(winStickerDefs(dailyMapId(addDays(DAY, -3)), DAY).some((def) => def.id === 'daily-2026-12-15')).toBe(true);
  // A win on an ordinary map earns that map's stickers and no surprise sticker.
  const meadow = earnStickers({}, winFacts('meadow', 1), DAY, winStickerDefs('meadow', DAY));
  expect(meadow.fresh.map((def) => def.id)).toEqual(['map_meadow']);
  // A surprise win earns no ordinary map sticker, and no gold one.
  const surprise = earnStickers({}, winFacts(dailyMapId(DAY), 3), DAY, winStickerDefs(dailyMapId(DAY), DAY));
  expect(surprise.fresh.map((def) => def.id)).toEqual(['daily-2026-12-18']);
  expect(stickersData.stickers.some((def) => def.id.startsWith('daily-'))).toBe(false);
});

test('surprise stickers survive saving and loading; made-up ids and empty dates do not', () => {
  const stored = { 'daily-2026-12-18': DAY, 'daily-2026-12-19': '', 'daily-later': DAY, map_meadow: DAY, nonsense: DAY, 'daily-2026-12-20': 5 };
  expect(stickersFrom(stored)).toEqual({ 'daily-2026-12-18': DAY, map_meadow: DAY });
  const save = { ...defaultSave(), stickers: { 'daily-2026-12-18': DAY } };
  expect(readSave(JSON.parse(JSON.stringify(save))).save.stickers).toEqual({ 'daily-2026-12-18': DAY });
  // The book counter counts the fixed stickers only.
  expect(countEarned({ 'daily-2026-12-18': DAY }).earned).toBe(0);
});

test('the book lists every earned surprise sticker, newest first, on the special page, in pages of twelve', () => {
  expect(stickerDefsFor({})).toEqual(stickersData.stickers);
  const days = Array.from({ length: 30 }, (_, n) => addDays('2026-11-01', n));
  // Earned out of order, to show the list is sorted by date and not by when it was added.
  const book = Object.fromEntries([...days].reverse().map((day) => [dailyMapId(day), day]));
  const listed = dailyStickersIn(book);
  expect(listed.map((def) => def.id)).toEqual([...days].reverse().map((day) => dailyMapId(day)));
  const defs = stickerDefsFor(book);
  const special = bookPages(defs).filter((page) => page.tab === 'special');
  expect(special).toHaveLength(Math.ceil(30 / PER_PAGE));
  expect(special[0]!.ids).toHaveLength(PER_PAGE);
  expect(special[0]!.ids[0]).toBe('daily-2026-11-30');
  expect(special.flatMap((page) => page.ids)).toEqual(listed.map((def) => def.id));
  // The other tabs are as before.
  expect(bookPages(defs).filter((page) => page.tab !== 'special').flatMap((p) => p.ids).sort()).toEqual(
    bookPages(stickersData.stickers).filter((page) => page.tab !== 'special').flatMap((p) => p.ids).sort(),
  );
});

test('with no surprise stickers the special page still shows its empty outlines', () => {
  const special = bookPages(stickerDefsFor({})).filter((page) => page.tab === 'special');
  expect(special).toHaveLength(1);
  expect(special[0]!.ids).toEqual([]);
});

test('the debug day offset is kept on the device and only counts days ahead', () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  };
  expect(loadDailyOffset(storage)).toBe(0);
  saveDailyOffset(storage, 3);
  expect(store.get(DAILY_OFFSET_KEY)).toBe('3');
  expect(loadDailyOffset(storage)).toBe(3);
  saveDailyOffset(storage, 0);
  expect(store.has(DAILY_OFFSET_KEY)).toBe(false);
  for (const bad of ['abc', '-2', '1.5', String(MAX_DAILY_OFFSET + 1), 'NaN', '']) {
    store.set(DAILY_OFFSET_KEY, bad);
    expect(loadDailyOffset(storage)).toBe(0);
  }
  expect(loadDailyOffset(null)).toBe(0);
  saveDailyOffset(null, 4);
  const broken = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
    removeItem: () => {
      throw new Error('blocked');
    },
  };
  expect(loadDailyOffset(broken)).toBe(0);
  expect(() => saveDailyOffset(broken, 2)).not.toThrow();
  expect(() => saveDailyOffset(broken, 0)).not.toThrow();
  expect(dailyDateFor(DAY, 0)).toBe(DAY);
  expect(dailyDateFor(DAY, 1)).toBe('2026-12-19');
  expect(dailyDateFor('2026-12-31', 1)).toBe('2027-01-01');
});
