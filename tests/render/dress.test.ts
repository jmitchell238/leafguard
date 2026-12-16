import { BOARD_EXTENT } from '../../src/render/view/board';
import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { ROAD_EXTENSION, SHOP_X, TOP_BAR, dressMap, type Decor } from '../../src/render/map/dress';
import { MEADOW_THEME } from '../../src/render/map/themes';
import { distanceToPath } from '../../src/sim/geometry';
import { canPlace } from '../../src/sim/systems/commands';
import { World } from '../../src/sim/world';

const data = loadGameData();
const world = new World(data, 'meadow', 'easy');
const smallest = [...data.towers].sort((a, b) => a.footprint - b.footprint)[0]!;
const canStand = (x: number, y: number): boolean => canPlace(world, smallest, x, y);
const dress = (seed = MEADOW_THEME.seed): Decor[] =>
  dressMap({ map: world.map, path: world.path, theme: { ...MEADOW_THEME, seed }, canStand });
const bigOnes = (list: Decor[]): Decor[] => list.filter((d) => d.big && d.role !== 'treehouse');

test('the same seed dresses the meadow the same way', () => {
  expect(dress()).toEqual(dress());
  expect(dress(7)).not.toEqual(dress());
  expect(dress().length).toBeGreaterThan(300);
});

test('nothing big covers the road', () => {
  for (const d of bigOnes(dress())) {
    for (const c of d.clear) {
      expect(distanceToPath(world.path, c.x, c.y)).toBeGreaterThanOrEqual(c.r + world.map.trackWidth / 2);
    }
  }
});

test('nothing sits in the shop strip', () => {
  for (const d of dress()) expect(d.x).toBeLessThanOrEqual(SHOP_X);
});

test('nothing tall stands in the top bar', () => {
  for (const d of dress().filter((x) => x.tall)) expect(d.y).toBeGreaterThanOrEqual(TOP_BAR);
});

test('big decor never stands where a friend could', () => {
  const big = bigOnes(dress());
  expect(big.length).toBeGreaterThan(20);
  for (const d of big) expect(canStand(d.x, d.y)).toBe(false);
});


const dressWide = (): Decor[] =>
  dressMap({ map: world.map, path: world.path, theme: MEADOW_THEME, canStand, extent: BOARD_EXTENT });

test('dressing the margins leaves the board exactly as it was', () => {
  const plain = dress();
  const wide = dressWide();
  expect(wide.length).toBeGreaterThan(plain.length + 300);
  const wideSet = new Set(wide.map((d) => JSON.stringify(d)));
  for (const d of plain) expect(wideSet.has(JSON.stringify(d))).toBe(true);
});

test('the margins are filled with trees on every side', () => {
  const trees = dressWide().filter((d) => d.role === 'tree');
  const inBox = (x0: number, y0: number, x1: number, y1: number): number =>
    trees.filter((d) => d.x >= x0 && d.x <= x1 && d.y >= y0 && d.y <= y1).length;
  expect(inBox(-600, -200, 0, 1400)).toBeGreaterThan(40);
  expect(inBox(1360, -200, 2200, 1400)).toBeGreaterThan(40);
  expect(inBox(0, -200, 1360, 100)).toBeGreaterThan(5);
  expect(inBox(0, 1200, 1360, 1400)).toBeGreaterThan(5);
});

test('margin decor stays off the road, even where the road runs out past the path ends', () => {
  const start = world.path.pointAt(0);
  const end = world.path.pointAt(world.path.length);
  const gates = [start, end].map((p) => ({ x: p[0] - ROAD_EXTENSION - 10, y: p[1] }));
  for (const d of dressWide().filter((x) => x.big && x.role !== 'treehouse')) {
    for (const c of d.clear) {
      for (const g of gates) {
        // Only the three trees that close each road end may sit on it.
        if (Math.hypot(d.x - g.x, d.y - g.y) < 120) continue;
        if (c.x < -80 && Math.abs(c.y - g.y) < 100 && c.x > g.x - 20) {
          expect(Math.abs(c.y - g.y) - c.r).toBeGreaterThanOrEqual(world.map.trackWidth / 2 - 1);
        }
      }
    }
  }
});

test('no tall margin tree reaches far into the play area', () => {
  const area = world.map.playArea;
  for (const d of dressWide().filter((x) => x.tall && x.role === 'tree')) {
    if (d.x >= area.x && d.x <= area.x + area.width && d.y >= area.y && d.y <= area.y + area.height) continue;
    const c = d.clear[0]!;
    const gap = Math.hypot(
      Math.max(area.x - c.x, 0, c.x - (area.x + area.width)),
      Math.max(area.y - c.y, 0, c.y - (area.y + area.height)),
    );
    if (d.x < -100 || d.x > 1400 || d.y < 60 || d.y > 1240) expect(c.r - gap).toBeLessThanOrEqual(260);
  }
});
