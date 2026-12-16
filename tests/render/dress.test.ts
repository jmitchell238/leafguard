import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { SHOP_X, TOP_BAR, dressMap, type Decor } from '../../src/render/map/dress';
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
