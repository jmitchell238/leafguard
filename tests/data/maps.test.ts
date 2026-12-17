import { describe, expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import type { MapDef } from '../../src/data/schema';
import { distanceToPath } from '../../src/sim/geometry';
import { canPlace } from '../../src/sim/systems/commands';
import { World } from '../../src/sim/world';

const data = loadGameData();
const squirrel = data.towers.find((tower) => tower.id === 'acorn_squirrel');
if (!squirrel) throw new Error('missing acorn_squirrel');

/** Places the Acorn Squirrel could stand, on a grid, by the sim's own check. */
function legalSpots(world: World, grid = 20): number {
  const area = world.map.playArea;
  const r = squirrel!.footprint;
  let count = 0;
  for (let y = area.y + r; y <= area.y + area.height - r; y += grid) {
    for (let x = area.x + r; x <= area.x + area.width - r; x += grid) {
      if (canPlace(world, squirrel!, x, y)) count += 1;
    }
  }
  return count;
}

function worldFor(map: MapDef): World {
  return new World(data, map.id, 'easy');
}

/** Every map keeps at least this many legal squirrel spots on the 20-unit grid (Snowy Hill and Lily Pond are the tight ones). */
const MIN_SPOTS = 900;
/** How many roads each map has: a fork (Autumn Woods) or two entrances (Snowy Hill) give two. */
const ROADS: Record<string, number> = { meadow: 1, autumn_woods: 2, lily_pond: 1, snowy_hill: 2 };

const NEW_MAPS = ['meadow', 'autumn_woods', 'lily_pond', 'snowy_hill'];

test('the four maps play in order, each with its own look', () => {
  expect(data.maps.map((map) => map.id)).toEqual(NEW_MAPS);
  expect(data.maps.map((map) => map.theme)).toEqual(['meadow', 'autumn', 'pond', 'snow']);
});

describe.each(NEW_MAPS)('%s', (id) => {
  const map = data.mapsById.get(id)!;
  const world = worldFor(map);
  const half = map.trackWidth / 2;
  const area = map.playArea;

  test('it has the roads the plan says', () => {
    expect(world.paths).toHaveLength(ROADS[id] ?? -1);
  });

  test('every road comes in past the top or left edge, and stays inside the play area after that', () => {
    for (const road of world.paths) {
      const first = road.pointAt(0);
      expect(first[0] <= -60 || first[1] <= -60).toBe(true);
      let inside = false;
      for (let d = 0; d <= road.length; d += 4) {
        const [x, y] = road.pointAt(d);
        const within =
          x - half >= area.x && x + half <= area.x + area.width && y - half >= area.y && y + half <= area.y + area.height;
        if (within) inside = true;
        if (inside) expect(within, `${id} leaves the play area at ${Math.round(x)},${Math.round(y)}`).toBe(true);
      }
      expect(inside).toBe(true);
    }
  });

  test('no road ever crosses or touches itself', () => {
    for (const road of world.paths) {
      const samples: { x: number; y: number; d: number }[] = [];
      for (let d = 0; d <= road.length; d += 6) {
        const [x, y] = road.pointAt(d);
        samples.push({ x, y, d });
      }
      for (let i = 0; i < samples.length; i++) {
        for (let j = i + 1; j < samples.length; j++) {
          const a = samples[i]!;
          const b = samples[j]!;
          if (b.d - a.d < 360) continue;
          expect(Math.hypot(a.x - b.x, a.y - b.y), `${id}: road touches itself at ${Math.round(a.x)},${Math.round(a.y)}`).toBeGreaterThanOrEqual(
            map.trackWidth + 40,
          );
        }
      }
    }
  });

  test('every road ends at the treehouse, and the forks and entrances really are different roads', () => {
    const t = map.treehouse;
    expect(t.x).toBeGreaterThanOrEqual(area.x);
    expect(t.x).toBeLessThanOrEqual(area.x + area.width);
    expect(t.y).toBeGreaterThanOrEqual(area.y);
    expect(t.y).toBeLessThanOrEqual(area.y + area.height);
    for (const road of world.paths) {
      const end = road.pointAt(road.length);
      // The tree's trunk stands where the road stops.
      expect(Math.hypot(end[0] - (t.x + 70), end[1] - (t.y + 20))).toBeLessThanOrEqual(40);
      expect(end[0]).toBeGreaterThan(0);
    }
    if (world.paths.length > 1) {
      // Somewhere in the middle the roads are well apart.
      let apart = 0;
      for (let d = 0; d <= world.paths[0]!.length; d += 10) {
        const a = world.paths[0]!.pointAt(d);
        apart = Math.max(apart, distanceToPath(world.paths[1]!, a[0], a[1]));
      }
      expect(apart).toBeGreaterThan(200);
    }
  });

  test('the path never crosses water or a blocker', () => {
    for (const blocker of map.blockers) {
      for (const road of world.paths) {
        for (const [x, y] of blocker.polygon) expect(distanceToPath(road, x, y)).toBeGreaterThanOrEqual(half - 1);
      }
    }
  });

  test('friends cannot stand in water', () => {
    for (const blocker of map.blockers.filter((b) => b.kind === 'pond')) {
      const xs = blocker.polygon.map((p) => p[0]);
      const ys = blocker.polygon.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      expect(canPlace(world, squirrel!, cx, cy), `${id} ${blocker.id}`).toBe(false);
    }
  });

  test('there is enough open grass for friends', () => {
    expect(legalSpots(world)).toBeGreaterThanOrEqual(MIN_SPOTS);
  });
});
