import { expect, test } from 'vitest';
import { stickersData } from '../../src/data/stickers';
import { PER_PAGE, bookPages, firstPageOf, gridCells, stickerSize, swipeDirection, turned } from '../../src/render/ui/bookLayout';
import { BOOK_BUTTON, PLAYER_BUTTON, backpackSpot, bookSpot, pickerFaceSize, pickerSlots, playerSpot, starsBadgeSpot } from '../../src/render/ui/titleLayout';
import { STICKER_STRIP, stickerRow, victoryStack } from '../../src/render/ui/victoryLayout';
import { viewFor } from '../../src/render/view/viewport';

const view = viewFor(1600, 1200);

test('every sticker is on exactly one book page and the special page is kept empty', () => {
  const pages = bookPages(stickersData.stickers);
  const ids = pages.flatMap((p) => p.ids);
  expect(ids.sort()).toEqual(stickersData.stickers.map((d) => d.id).sort());
  expect(new Set(ids).size).toBe(ids.length);
  for (const page of pages) expect(page.ids.length).toBeLessThanOrEqual(PER_PAGE);
  expect(pages.filter((p) => p.tab === 'maps')).toHaveLength(2);
  expect(pages.find((p) => p.tab === 'special')!.ids).toEqual([]);
  expect(pages[firstPageOf(pages, 'friends')]!.tab).toBe('friends');
});

test('turning stops at the ends and a swipe needs a long, mostly sideways drag', () => {
  expect(turned(0, -1, 5)).toBe(0);
  expect(turned(4, 1, 5)).toBe(4);
  expect(turned(2, 1, 5)).toBe(3);
  expect(swipeDirection(-300, 10)).toBe(1);
  expect(swipeDirection(300, 10)).toBe(-1);
  expect(swipeDirection(60, 0)).toBe(0);
  expect(swipeDirection(200, 200)).toBe(0);
});

test('stickers sit in a 4 by 3 grid that fits the page', () => {
  const cells = gridCells(12, 0, 0, 1200, 720);
  expect(cells).toHaveLength(12);
  expect(cells[0]).toEqual({ x: 150, y: 120 });
  expect(cells[11]).toEqual({ x: 1050, y: 600 });
  expect(gridCells(30, 0, 0, 1200, 720)).toHaveLength(12);
  expect(stickerSize(1200, 720)).toBeLessThanOrEqual(240);
  expect(stickerSize(1200, 720)).toBeGreaterThanOrEqual(110);
});

test('title buttons are tap-sized and do not overlap', () => {
  expect(PLAYER_BUTTON).toBeGreaterThanOrEqual(110);
  expect(BOOK_BUTTON).toBeGreaterThanOrEqual(110);
  const badge = starsBadgeSpot(view);
  const player = playerSpot(view);
  expect(player.x - PLAYER_BUTTON / 2).toBeGreaterThanOrEqual(badge.x + 220);
  const pack = backpackSpot(view);
  const book = bookSpot(view);
  expect(book.y).toBe(pack.y);
  expect(book.x - BOOK_BUTTON / 2).toBeGreaterThan(pack.x + 80);
});

test('the picker centres its faces, with a plus while there is room', () => {
  const slots = pickerSlots(view, 2, true);
  expect(slots).toHaveLength(3);
  const mid = (slots[0]!.x + slots[2]!.x) / 2;
  expect(mid).toBeCloseTo((view.left + view.right) / 2);
  expect(pickerSlots(view, 4, false)).toHaveLength(4);
  expect(pickerFaceSize(view, 3)).toBeGreaterThanOrEqual(110);
});

test('the win board has room for the sticker strip, and the row shrinks when crowded', () => {
  const plain = victoryStack(false, 110, 250, 329);
  const withStickers = victoryStack(true, 110, 250, 329);
  expect(plain.heights).toEqual([110, 250, 329]);
  expect(withStickers.heights).toEqual([110, 250, STICKER_STRIP, 329]);
  const used = withStickers.heights.reduce((a, b) => a + b, 0) + withStickers.gap * 3;
  expect(used).toBeLessThanOrEqual(912);
  expect(stickerRow(0, 800, 900).xs).toEqual([]);
  const two = stickerRow(2, 800, 900);
  expect(two.xs[0]! + two.xs[1]!).toBeCloseTo(1600);
  const many = stickerRow(8, 800, 900);
  expect(many.size).toBeLessThan(124);
  expect(many.xs[7]! + many.size / 2).toBeLessThanOrEqual(800 + 450 + 0.001);
});
