import { expect, test } from 'vitest';
import meadow from '../../data/maps/meadow.json';
import type { Point } from '../../src/data/schema';
import { bake } from '../../src/sim/path';

test('a straight line bakes to its length and clamps', () => {
  const path = bake(
    [
      [0, 0],
      [500, 0],
      [1000, 0],
    ],
    0.5,
  );
  expect(path.length).toBeGreaterThan(999);
  expect(path.length).toBeLessThan(1001);
  expect(path.pointAt(0)[0]).toBeCloseTo(0, 0);
  expect(path.pointAt(0)[1]).toBeCloseTo(0, 0);
  expect(path.pointAt(500)[0]).toBeCloseTo(500, 0);
  expect(path.pointAt(500)[1]).toBeCloseTo(0, 0);
  expect(path.pointAt(1000)[0]).toBeCloseTo(1000, 0);
  expect(path.pointAt(1000)[1]).toBeCloseTo(0, 0);
  expect(path.pointAt(-5)).toEqual(path.pointAt(0));
  expect(path.pointAt(2000)).toEqual(path.pointAt(path.length));
});

test('the meadow path is a smooth forward curve', () => {
  const points = meadow.paths[0]!.points as Point[];
  const path = bake(points, meadow.paths[0]!.tension);
  expect(path.length).toBeGreaterThan(3400);
  expect(path.length).toBeLessThan(3800);
  const first = path.pointAt(0);
  const last = path.pointAt(path.length);
  expect(first[0]).toBeCloseTo(-80, 0);
  expect(first[1]).toBeCloseTo(280, 0);
  expect(last[0]).toBeCloseTo(1230, 0);
  expect(last[1]).toBeCloseTo(880, 0);

  let previous = path.pointAt(0);
  for (let distance = 10; distance <= path.length; distance += 10) {
    const point = path.pointAt(distance);
    const step = Math.hypot(point[0] - previous[0], point[1] - previous[1]);
    expect(step).toBeLessThanOrEqual(12);
    expect(point[0]).toBeGreaterThanOrEqual(-80);
    expect(point[0]).toBeLessThanOrEqual(1230);
    previous = point;
  }

  previous = path.pointAt(0);
  for (let distance = 1; distance <= path.length; distance += 1) {
    const point = path.pointAt(distance);
    const step = Math.hypot(point[0] - previous[0], point[1] - previous[1]);
    expect(step).toBeLessThanOrEqual(2);
    previous = point;
  }
});
