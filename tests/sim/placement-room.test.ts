import { describe, expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { placementData } from '../../src/data/placement';
import { canPlace } from '../../src/sim/systems/commands';
import { nearestValidSpot } from '../../src/sim/systems/snap';
import { World } from '../../src/sim/world';

const data = loadGameData();
const squirrel = data.towersById.get('acorn_squirrel')!;
const biggest = data.towers.reduce((a, b) => (b.footprint > a.footprint ? b : a));

function spots(world: World, tower = squirrel, grid = 20): { x: number; y: number }[] {
  const area = world.map.playArea;
  const out: { x: number; y: number }[] = [];
  for (let y = area.y; y <= area.y + area.height; y += grid) {
    for (let x = area.x; x <= area.x + area.width; x += grid) if (canPlace(world, tower, x, y)) out.push({ x, y });
  }
  return out;
}

/** Fewest legal spots (20-unit grid, smallest footprint) each map must keep. Rocky Canyon is mostly rock. */
const MIN_SPOTS = 800;
const MIN_BY_MAP: Record<string, number> = { rocky_canyon: 150 };

describe.each(data.maps.map((map) => map.id))('room to place on %s', (id) => {
  const world = new World(data, id, 'easy');

  test('there are enough legal spots, for the smallest and the biggest friend', () => {
    const small = spots(world).length;
    const big = spots(world, biggest).length;
    console.log(`spots ${id}: ${small} (${squirrel.id}), ${big} (${biggest.id})`);
    expect(small).toBeGreaterThanOrEqual(MIN_BY_MAP[id] ?? MIN_SPOTS);
    expect(big).toBeGreaterThanOrEqual((MIN_BY_MAP[id] ?? MIN_SPOTS) * 0.6);
  });

  test('a drop within the snap radius of a legal spot always lands on a legal spot', () => {
    const legal = new Set(spots(world).map((p) => `${p.x},${p.y}`));
    const area = world.map.playArea;
    let tried = 0;
    let missed = 0;
    for (let y = area.y; y <= area.y + area.height; y += 60) {
      for (let x = area.x; x <= area.x + area.width; x += 60) {
        if (legal.has(`${x},${y}`)) continue;
        const near = [...legal].some((key) => {
          const [lx, ly] = key.split(',').map(Number) as [number, number];
          return Math.hypot(lx - x, ly - y) <= placementData.snapRadius - placementData.snapStep * 2;
        });
        if (!near) continue;
        tried += 1;
        const spot = nearestValidSpot(world, squirrel, x, y, placementData.snapRadius, placementData.snapStep);
        if (!spot || !canPlace(world, squirrel, spot.x, spot.y)) missed += 1;
      }
    }
    expect(tried).toBeGreaterThan(0);
    expect(missed).toBe(0);
  });
});

describe('nearestValidSpot', () => {
  const world = new World(data, 'meadow', 'easy');
  const [good] = spots(world);

  test('a legal spot stays where it is', () => {
    expect(nearestValidSpot(world, squirrel, good!.x, good!.y, 60, 8)).toEqual(good);
  });

  test('an illegal spot slides to a legal one inside the radius, and the same drop always gives the same answer', () => {
    const road = world.paths[0]!.pointAt(300);
    const a = nearestValidSpot(world, squirrel, road[0], road[1], placementData.snapRadius, placementData.snapStep);
    const b = nearestValidSpot(world, squirrel, road[0], road[1], placementData.snapRadius, placementData.snapStep);
    expect(a).not.toBeNull();
    expect(b).toEqual(a);
    expect(canPlace(world, squirrel, a!.x, a!.y)).toBe(true);
    expect(Math.hypot(a!.x - road[0], a!.y - road[1])).toBeLessThanOrEqual(placementData.snapRadius + 1e-6);
  });

  test('nothing within the radius gives null', () => {
    expect(nearestValidSpot(world, squirrel, -500, -500, 60, 8)).toBeNull();
  });

  test('a spot taken by another friend is avoided', () => {
    const w = new World(data, 'meadow', 'easy');
    w.seeds = 100000;
    expect(w.dispatch({ type: 'placeTower', towerId: squirrel.id, x: good!.x, y: good!.y }).ok).toBe(true);
    const spot = nearestValidSpot(w, squirrel, good!.x, good!.y, 80, 8);
    expect(spot).not.toBeNull();
    expect(canPlace(w, squirrel, spot!.x, spot!.y)).toBe(true);
  });
});
