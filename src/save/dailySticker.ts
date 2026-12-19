import { dailyMapConfig, type DailyMapConfig } from '../data/dailyMap';
import type { StickerDef } from '../data/stickers';
import { stickersData } from '../data/stickers';
import { dailyMapId, dateOfDailyId, motifFor, themeFor } from '../sim/dailyMap';
import type { StickerBook } from './stickers';

/** Art of a surprise sticker: not a picture file but a recipe, 'daily:<gloop>:<badge color>:<motif>'. The book draws it. */
export const DAILY_ART = 'daily:';

/** A surprise sticker's id is 'daily-YYYY-MM-DD' (the id of that day's map). */
export function isDailyStickerId(id: string): boolean {
  return dateOfDailyId(id) !== null;
}

/** The sticker for winning the Daily Surprise of this date. It lives on the 'special' page. */
export function dailyStickerDef(date: string, config: DailyMapConfig = dailyMapConfig): StickerDef {
  const theme = themeFor(date, config);
  return {
    id: dailyMapId(date),
    page: 'special',
    art: `${DAILY_ART}${theme.gloop}:${theme.badge}:${motifFor(date, config)}`,
    name: config.stickerName,
    rule: { kind: 'win', map: dailyMapId(date) },
  };
}

/** Every surprise sticker in this book, newest day first. */
export function dailyStickersIn(book: StickerBook, config: DailyMapConfig = dailyMapConfig): StickerDef[] {
  return Object.keys(book)
    .map((id) => dateOfDailyId(id))
    .filter((date): date is string => date !== null)
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0))
    .map((date) => dailyStickerDef(date, config));
}

/** The fixed stickers, then this book's surprise stickers (newest first): what the sticker book lists. */
export function stickerDefsFor(book: StickerBook): StickerDef[] {
  return [...stickersData.stickers, ...dailyStickersIn(book)];
}

/**
 * The stickers a win on this map may earn: the fixed ones, plus the day's surprise sticker when the map is a
 * Daily Surprise of today or an earlier day. A preview of a later day earns nothing.
 */
export function winStickerDefs(mapId: string, todayDate: string): StickerDef[] {
  const day = dateOfDailyId(mapId);
  return day !== null && day <= todayDate ? [...stickersData.stickers, dailyStickerDef(day)] : [...stickersData.stickers];
}

export interface DailyArt {
  gloop: string;
  /** '#RRGGBB' */
  color: string;
  motif: 'sun' | 'moon' | 'flower';
}

/** Read a surprise sticker's art recipe, or null when the text is not one. */
export function parseDailyArt(art: string): DailyArt | null {
  if (!art.startsWith(DAILY_ART)) return null;
  const [gloop, color, motif] = art.slice(DAILY_ART.length).split(':');
  if (!gloop || !color || !/^#[0-9a-fA-F]{6}$/.test(color)) return null;
  if (motif !== 'sun' && motif !== 'moon' && motif !== 'flower') return null;
  return { gloop, color, motif };
}
