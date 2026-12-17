import { expect, test } from 'vitest';
import { cardHeightFor, cardParts, cardWidthFor, mapGridLayout } from '../../src/render/ui/mapCards';
import { SAFE_CENTER, contextFor } from '../../src/render/view/viewport';

test('four cards sit in one row on a 4:3 screen, centered and not overlapping', () => {
  const grid = mapGridLayout(contextFor(1600, 1200, 1600).view, 4);
  expect(grid.cols).toBe(4);
  expect(grid.rows).toBe(1);
  const xs = grid.centers.map((c) => c.x);
  expect(xs[0]! + xs[3]!).toBeCloseTo(2 * SAFE_CENTER.x, 6);
  for (let n = 1; n < 4; n++) expect(xs[n]! - xs[n - 1]! - grid.cardW).toBeCloseTo(28, 6);
  expect(new Set(grid.centers.map((c) => c.y)).size).toBe(1);
});

test('a short wide screen falls back to two by two and stays inside the view', () => {
  // Not a shape the game produces today (the view is at least 1600 wide); it proves the fallback.
  const shortView = { left: 200, top: 0, right: 1400, bottom: 1200, width: 1200, height: 1200 };
  const grid = mapGridLayout(shortView, 4);
  expect(grid.cols).toBe(2);
  expect(grid.rows).toBe(2);
  expect(grid.centers[0]!.y).toBeCloseTo(grid.centers[1]!.y, 6);
  expect(grid.centers[2]!.y).toBeGreaterThan(grid.centers[0]!.y + grid.cardH);
  const top = grid.centers[0]!.y - grid.cardH / 2;
  const bottom = grid.centers[2]!.y + grid.cardH / 2;
  expect(top).toBeGreaterThanOrEqual(shortView.top);
  expect(bottom).toBeLessThanOrEqual(shortView.bottom - 250);
});

test('card parts fill the frame content area and stay centered', () => {
  const w = 340;
  const h = cardHeightFor(w);
  expect(cardWidthFor(h)).toBeCloseTo(w, 6);
  const { picture, plank, stars } = cardParts(w, h);
  expect(picture.x + picture.w / 2).toBeCloseTo(plank.x + plank.w / 2, 6);
  expect(picture.x + picture.w / 2).toBeCloseTo(stars.x + stars.w / 2, 6);
  expect(plank.y).toBeGreaterThan(picture.y + picture.h);
  expect(stars.y).toBeGreaterThan(plank.y + plank.h);
  expect(stars.y + stars.h).toBeCloseTo(h - 23, 6);
});

test('ten cards fit every screen shape: two rows of five, each at least 110 units', () => {
  const shapes: [number, number][] = [
    [1600, 1200], // 4:3 tablet
    [1920, 1080], // 16:9
    [2520, 1080], // 21:9
    [2400, 1080], // phone landscape
  ];
  for (const [w, h] of shapes) {
    const view = contextFor(w, h, w).view;
    const grid = mapGridLayout(view, 10);
    expect(grid.centers).toHaveLength(10);
    expect(grid.cardW).toBeGreaterThanOrEqual(110);
    expect(grid.cardH).toBeGreaterThanOrEqual(110);
    for (const c of grid.centers) {
      expect(c.x - grid.cardW / 2).toBeGreaterThanOrEqual(view.left - 0.001);
      expect(c.x + grid.cardW / 2).toBeLessThanOrEqual(view.right + 0.001);
    }
  }
  expect(mapGridLayout(contextFor(1600, 1200, 1600).view, 10).rows).toBe(2);
});
