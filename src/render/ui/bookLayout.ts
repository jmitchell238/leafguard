import type { StickerDef, StickerPage } from '../../data/stickers';
import { STICKER_PAGES } from '../../data/stickers';

/** Pure layout of the sticker book. World units; no Phaser. */
export const COLS = 4;
export const ROWS = 3;
export const PER_PAGE = COLS * ROWS;

export interface BookPage {
  tab: StickerPage;
  /** Sticker ids on this page, in book order. Empty on the reserved page. */
  ids: string[];
}

/** Every tab has one page, or more when it holds more than PER_PAGE stickers. A tab with no stickers keeps one empty page. */
export function bookPages(defs: readonly StickerDef[], perPage = PER_PAGE): BookPage[] {
  const pages: BookPage[] = [];
  for (const tab of STICKER_PAGES) {
    const ids = defs.filter((def) => def.page === tab).map((def) => def.id);
    if (ids.length === 0) pages.push({ tab, ids: [] });
    for (let n = 0; n < ids.length; n += perPage) pages.push({ tab, ids: ids.slice(n, n + perPage) });
  }
  return pages;
}

/** The first page of a tab. */
export function firstPageOf(pages: readonly BookPage[], tab: StickerPage): number {
  return Math.max(0, pages.findIndex((page) => page.tab === tab));
}

/** The page after turning, wrapping neither way: stays put at the ends. */
export function turned(index: number, direction: -1 | 1, count: number): number {
  return Math.min(count - 1, Math.max(0, index + direction));
}

/** A swipe turns the page: far enough sideways, and more sideways than up or down. Left swipe = next page. */
export function swipeDirection(dx: number, dy: number, minimum = 120): -1 | 1 | 0 {
  if (Math.abs(dx) < minimum || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}

export interface Cell {
  x: number;
  y: number;
}

/** Cell centres of a grid filling a rectangle, row by row. */
export function gridCells(count: number, left: number, top: number, width: number, height: number, cols = COLS, rows = ROWS): Cell[] {
  const w = width / cols;
  const h = height / rows;
  return Array.from({ length: Math.min(count, cols * rows) }, (_, n) => ({
    x: left + w * ((n % cols) + 0.5),
    y: top + h * (Math.floor(n / cols) + 0.5),
  }));
}

/** The biggest sticker that fits one cell, with room for its border and tilt. */
export function stickerSize(width: number, height: number, cols = COLS, rows = ROWS): number {
  return Math.min(width / cols, height / rows) * 0.88;
}
