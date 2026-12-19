import { expect, test } from 'vitest';
import { dailyMapFor } from '../../src/data/daily';
import { loadGameData } from '../../src/data/load';
import { addDays } from '../../src/platform/today';
import { DAILY_CARD, dailyCardParts, dailyCardRect, mapThumb } from '../../src/render/ui/dailyCard';
import { mapGridLayout } from '../../src/render/ui/mapCards';
import { SAFE_CENTER, contextFor } from '../../src/render/view/viewport';

const data = loadGameData();

test('the Daily Surprise card is centered, a big tap, and clear of the map grid on every screen shape we show', () => {
  for (const [w, h] of [
    [1600, 1200],
    [1920, 1080],
    [2800, 1200],
    [1200, 1200],
  ] as const) {
    const view = contextFor(w, h, 1600).view;
    const rect = dailyCardRect(view);
    expect(rect.x + rect.w / 2).toBeCloseTo(SAFE_CENTER.x, 6);
    expect(rect.w).toBeGreaterThanOrEqual(110);
    expect(rect.h).toBeGreaterThanOrEqual(110);
    expect(rect.y + rect.h).toBeLessThanOrEqual(view.bottom);
    const grid = mapGridLayout(view, data.maps.length);
    const gridBottom = Math.max(...grid.centers.map((c) => c.y)) + grid.cardH / 2;
    expect(rect.y).toBeGreaterThanOrEqual(gridBottom);
  }
});

test('the picture and the sticker slot sit inside the card without touching', () => {
  const { thumb, slot } = dailyCardParts();
  expect(thumb.x).toBeGreaterThanOrEqual(0);
  expect(thumb.y + thumb.h).toBeLessThanOrEqual(DAILY_CARD.h);
  expect(thumb.x + thumb.w).toBeLessThan(slot.x - slot.size / 2);
  expect(slot.x + slot.size / 2).toBeLessThanOrEqual(DAILY_CARD.w);
  expect(slot.size).toBeGreaterThanOrEqual(110);
});

test('the little map keeps every road, tree and the treehouse inside its box', () => {
  const box = dailyCardParts().thumb;
  for (let n = 0; n < 40; n++) {
    const map = dailyMapFor(data, addDays('2026-12-18', n));
    const thumb = mapThumb(map, box);
    expect(thumb.roads).toHaveLength(map.paths.length);
    expect(thumb.blockers).toHaveLength(map.blockers.length);
    for (const road of thumb.roads) {
      expect(road.length).toBeGreaterThan(10);
      for (const [x, y] of road) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(box.w);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(box.h);
      }
    }
    for (const b of thumb.blockers) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(box.w + 0.001);
      expect(b.y + b.h).toBeLessThanOrEqual(box.h + 0.001);
    }
    expect(thumb.house).toEqual(thumb.roads[0]![thumb.roads[0]!.length - 1]);
    expect(thumb.roadWidth).toBeGreaterThanOrEqual(4);
  }
});

test('two days look different on the card', () => {
  const box = dailyCardParts().thumb;
  const a = mapThumb(dailyMapFor(data, '2026-12-18'), box);
  const b = mapThumb(dailyMapFor(data, '2026-12-19'), box);
  expect(a.roads).not.toEqual(b.roads);
});
