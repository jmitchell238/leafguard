import { expect, test } from 'vitest';
import { backdropFor } from '../../src/render/ui/backdrop';
import { BACKPACK_BUTTON, backpackSpot, lifeCounts, powerupRow, starsBadgeSpot } from '../../src/render/ui/titleLayout';
import { viewFor } from '../../src/render/view/viewport';
import { starTotal } from '../../src/save/starTotal';

const views = [viewFor(1600, 1200), viewFor(2600, 1200), viewFor(2800, 1600), viewFor(1700, 1300)];

function overlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
}

test('the backpack is big enough to tap and clears EXIT, Settings, the version tag, PLAY and the gift', () => {
  expect(BACKPACK_BUTTON).toBeGreaterThanOrEqual(110);
  for (const view of views) {
    const at = backpackSpot(view);
    const pack = { x: at.x, y: at.y, w: BACKPACK_BUTTON, h: BACKPACK_BUTTON };
    const back = backdropFor(view);
    const others = [
      { x: view.left + 140, y: view.bottom - 160, w: 180, h: 180 },
      { x: view.right - 140, y: view.bottom - 160, w: 180, h: 180 },
      { x: view.right - 330, y: view.bottom - 50, w: 260, h: 110 },
      { x: back.signX, y: 500, w: 470 * back.signScale, h: 340 * back.signScale },
      { x: back.signX, y: view.top + 185, w: 230, h: 230 },
    ];
    for (const other of others) expect(overlap(pack, other)).toBe(false);
    expect(pack.x - BACKPACK_BUTTON / 2).toBeGreaterThanOrEqual(view.left);
  }
});

test('the star badge sits under the DEBUG badge, inside the view', () => {
  for (const view of views) {
    const at = starsBadgeSpot(view);
    expect(at.y - 45).toBeGreaterThan(view.top + 16 + 60);
    expect(at.x).toBeGreaterThanOrEqual(view.left);
  }
});

test('the power-up row has five big taps in order, centred, inside the view', () => {
  for (const view of views) {
    const row = powerupRow(view, 5);
    expect(row).toHaveLength(5);
    for (const slot of row) expect(slot.size).toBeGreaterThanOrEqual(110);
    for (let n = 1; n < 5; n++) expect(row[n]!.x).toBeGreaterThan(row[n - 1]!.x + row[n]!.size - 1);
    expect(row[0]!.x - row[0]!.size / 2).toBeGreaterThanOrEqual(view.left);
    expect(row[4]!.x + row[4]!.size / 2).toBeLessThanOrEqual(view.right);
    expect((row[0]!.x + row[4]!.x) / 2).toBeCloseTo((view.left + view.right) / 2);
  }
});

test('leaves and butterflies follow Sparkles', () => {
  expect(lifeCounts(0)).toEqual({ leaves: 0, butterflies: 0 });
  const full = lifeCounts(100);
  expect(full.leaves).toBeGreaterThanOrEqual(6);
  expect(full.leaves).toBeLessThanOrEqual(10);
  expect(full.butterflies).toBeGreaterThanOrEqual(2);
  expect(full.butterflies).toBeLessThanOrEqual(3);
  expect(lifeCounts(30).leaves).toBeGreaterThan(0);
});

test('the star total adds the best stars of every map', () => {
  expect(starTotal({})).toBe(0);
  expect(starTotal(undefined)).toBe(0);
  expect(starTotal({ meadow: 3, creek: 1, hill: 2 })).toBe(6);
});

import { CHECK_BUTTON, DECOR_BUTTON, SHELF_SLOT, checkSpot, clampShelfScroll, decorButtonSpot, decorOffset, overShelf, shelfContentWidth, shelfRect, shelfSlots, walletBadgeSpot } from '../../src/render/ui/titleLayout';
import { bookSpot } from '../../src/render/ui/titleLayout';
import { decorationsData } from '../../src/data/decorations';

test('the decorate button is a big tap, stacked above the backpack and clear of the other buttons', () => {
  expect(DECOR_BUTTON).toBeGreaterThanOrEqual(110);
  for (const view of views) {
    const at = decorButtonSpot(view);
    const me = { x: at.x, y: at.y, w: DECOR_BUTTON, h: DECOR_BUTTON };
    const pack = backpackSpot(view);
    const book = bookSpot(view);
    const stars = starsBadgeSpot(view);
    expect(overlap(me, { x: pack.x, y: pack.y, w: BACKPACK_BUTTON, h: BACKPACK_BUTTON })).toBe(false);
    expect(overlap(me, { x: book.x, y: book.y, w: 160, h: 160 })).toBe(false);
    expect(overlap(me, { x: stars.x + 110, y: stars.y, w: 220, h: 90 })).toBe(false);
    expect(me.x - DECOR_BUTTON / 2).toBeGreaterThanOrEqual(view.left);
  }
});

test('decorations sit where the tree is: no shift on the 4:3 title, shifted with the painting on wide ones', () => {
  expect(decorOffset(viewFor(1600, 1200))).toBe(0);
  const wide = viewFor(2800, 1200);
  expect(decorOffset(wide)).toBe(backdropFor(wide).left - backdropFor(viewFor(1600, 1200)).left);
});

test('the allowed area stays above the shelf so a decoration is never hidden by it', () => {
  for (const view of views) {
    expect(decorationsData.area.bottom).toBeLessThan(shelfRect(view).top);
  }
});

test('the shelf: slots big enough to tap, in one row, scroll clamped', () => {
  expect(SHELF_SLOT).toBeGreaterThanOrEqual(110);
  expect(CHECK_BUTTON).toBeGreaterThanOrEqual(110);
  for (const view of views) {
    const shelf = shelfRect(view);
    expect(shelf.top + shelf.h).toBe(view.bottom);
    expect(overShelf(view, shelf.top - 1)).toBe(false);
    expect(overShelf(view, shelf.top)).toBe(true);
    const slots = shelfSlots(view, 12);
    for (const slot of slots) {
      expect(slot.y - SHELF_SLOT / 2).toBeGreaterThanOrEqual(shelf.top);
      expect(slot.y + SHELF_SLOT / 2).toBeLessThanOrEqual(view.bottom);
    }
    for (let n = 1; n < slots.length; n++) expect(slots[n]!.x - slots[n - 1]!.x).toBeGreaterThan(SHELF_SLOT);
    const check = checkSpot(view);
    expect(check.y + CHECK_BUTTON / 2).toBeLessThan(shelf.top);
    expect(check.x + CHECK_BUTTON / 2).toBeLessThanOrEqual(view.right);
    expect(walletBadgeSpot(view).y + 45).toBeLessThan(shelf.top);
  }
});

test('shelf scrolling never leaves a gap and a short row does not move', () => {
  const view = viewFor(1600, 1200);
  const total = shelfContentWidth(12);
  expect(total).toBeGreaterThan(view.width);
  expect(clampShelfScroll(50, 12, view.width)).toBe(0);
  expect(clampShelfScroll(-99999, 12, view.width)).toBe(view.width - total);
  expect(clampShelfScroll(-300, 12, view.width)).toBe(-300);
  expect(clampShelfScroll(-300, 3, view.width)).toBe(0);
  expect(clampShelfScroll(Number.NaN, 12, view.width)).toBe(0);
  expect(shelfContentWidth(0)).toBe(0);
});
