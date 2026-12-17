import { describe, expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import type { MapDef } from '../../src/data/schema';
import { circleTouchesPolygon, distanceToPath } from '../../src/sim/geometry';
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

/** Every map keeps at least this many legal squirrel spots on the 20-unit grid (Snowy Hill and Lily Pond are the tight ones). Rocky Canyon is mostly rock, so it has far fewer. */
const MIN_SPOTS = 900;
const MIN_SPOTS_BY_MAP: Record<string, number> = { rocky_canyon: 150 };
/** How many roads each map has: a fork (Autumn Woods, Mushroom Hollow's three lanes) or several entrances give more than one. */
const ROADS: Record<string, number> = {
  meadow: 1,
  autumn_woods: 2,
  lily_pond: 1,
  snowy_hill: 2,
  twilight_garden: 1,
  sandy_shore: 1,
  mushroom_hollow: 3,
  berry_orchard: 2,
  rocky_canyon: 1,
  cloud_castle: 3,
};
/** The edge each road comes in past, in road order. */
const ENTRANCES: Record<string, string[]> = {
  meadow: ['left'],
  autumn_woods: ['top', 'top'],
  lily_pond: ['left'],
  snowy_hill: ['left', 'left'],
  twilight_garden: ['left'],
  sandy_shore: ['right'],
  mushroom_hollow: ['left', 'left', 'left'],
  berry_orchard: ['left', 'right'],
  rocky_canyon: ['top'],
  cloud_castle: ['left', 'top', 'bottom'],
};

const ALL_MAPS = Object.keys(ROADS);

function edgeOf(map: MapDef, x: number, y: number): string | null {
  const area = map.playArea;
  if (x <= area.x - 60) return 'left';
  if (y <= area.y - 60) return 'top';
  if (x >= area.x + area.width + 60) return 'right';
  if (y >= area.y + area.height + 60) return 'bottom';
  return null;
}

test('ten maps play in order, each with its own look', () => {
  expect(data.maps.map((map) => map.id)).toEqual(ALL_MAPS);
  expect(data.maps.map((map) => map.theme)).toEqual([
    'meadow',
    'autumn',
    'pond',
    'snow',
    'twilight',
    'beach',
    'mushroom',
    'orchard',
    'canyon',
    'cloud',
  ]);
  expect(new Set(data.maps.map((map) => map.theme)).size).toBe(10);
});

describe.each(ALL_MAPS)('%s', (id) => {
  const map = data.mapsById.get(id)!;
  const world = worldFor(map);
  const half = map.trackWidth / 2;
  const area = map.playArea;

  test('it has the roads the plan says', () => {
    expect(world.paths).toHaveLength(ROADS[id] ?? -1);
  });

  test('every road comes in past the edge the plan says, and stays inside the play area after that', () => {
    const edges: string[] = [];
    for (const road of world.paths) {
      const first = road.pointAt(0);
      edges.push(edgeOf(map, first[0], first[1]) ?? 'inside');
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
    expect(edges).toEqual(ENTRANCES[id]);
  });

  test('no road ever crosses or touches itself', () => {
    const bad: string[] = [];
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
          if (Math.hypot(a.x - b.x, a.y - b.y) < map.trackWidth + 40) bad.push(`${id}: road touches itself at ${Math.round(a.x)},${Math.round(a.y)}`);
        }
      }
    }
    expect(bad).toEqual([]);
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
    // Somewhere in the middle every pair of roads is well apart.
    for (let i = 0; i < world.paths.length; i++) {
      for (let j = i + 1; j < world.paths.length; j++) {
        let apart = 0;
        for (let d = 0; d <= world.paths[i]!.length; d += 10) {
          const a = world.paths[i]!.pointAt(d);
          apart = Math.max(apart, distanceToPath(world.paths[j]!, a[0], a[1]));
        }
        expect(apart, `${id}: roads ${i} and ${j}`).toBeGreaterThan(200);
      }
    }
  });

  test('roads meet only where they fork or merge: shared at the start and the end, never crossing in the middle', () => {
    for (let i = 0; i < world.paths.length; i++) {
      for (let j = 0; j < world.paths.length; j++) {
        if (i === j) continue;
        const flags: boolean[] = [];
        for (let d = 0; d <= world.paths[i]!.length; d += 6) {
          const [x, y] = world.paths[i]!.pointAt(d);
          flags.push(distanceToPath(world.paths[j]!, x, y) < 20);
        }
        // runs of "shared": at most one at the very start and one at the very end.
        const runs: { from: number; to: number }[] = [];
        flags.forEach((shared, n) => {
          if (!shared) return;
          const last = runs[runs.length - 1];
          if (last && last.to === n - 1) last.to = n;
          else runs.push({ from: n, to: n });
        });
        for (const run of runs) {
          const atStart = run.from === 0;
          const atEnd = run.to === flags.length - 1;
          expect(atStart || atEnd, `${id}: road ${i} meets road ${j} in the middle at ${run.from * 6}`).toBe(true);
        }
        expect(runs.length).toBeLessThanOrEqual(2);
      }
    }
  });

  test('the path never crosses water or a blocker', () => {
    for (const shape of [...map.blockers.map((b) => b.polygon), ...map.water]) {
      for (const road of world.paths) {
        for (let d = 0; d <= road.length; d += 8) {
          const [x, y] = road.pointAt(d);
          expect(circleTouchesPolygon(x, y, half, shape), `${id}: road touches a blocker or water at ${Math.round(x)},${Math.round(y)}`).toBe(false);
        }
      }
    }
    for (const blocker of map.blockers) {
      for (const road of world.paths) {
        for (const [x, y] of blocker.polygon) expect(distanceToPath(road, x, y)).toBeGreaterThanOrEqual(half - 1);
      }
    }
  });

  test('friends cannot stand on rock, in water or in the sea', () => {
    for (const blocker of map.blockers.filter((b) => b.kind !== 'pond')) {
      const xs = blocker.polygon.map((p) => p[0]);
      const ys = blocker.polygon.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      expect(canPlace(world, squirrel!, cx, cy), `${id} ${blocker.id}`).toBe(false);
    }
    for (const water of map.water) {
      const xs = water.map((p) => p[0]);
      const ys = water.map((p) => p[1]);
      // Straight down from the middle of the sea's top: the first point inside it, then well past the shore.
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      expect(canPlace(world, squirrel!, cx, Math.min(map.playArea.y + map.playArea.height - 30, Math.max(...ys) - 40)), `${id} sea`).toBe(false);
    }
  });

  test('friends cannot stand in a pond', () => {
    for (const blocker of map.blockers.filter((b) => b.kind === 'pond')) {
      const xs = blocker.polygon.map((p) => p[0]);
      const ys = blocker.polygon.map((p) => p[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
      expect(canPlace(world, squirrel!, cx, cy), `${id} ${blocker.id}`).toBe(false);
    }
  });

  test('there is enough open grass for friends', () => {
    expect(legalSpots(world)).toBeGreaterThanOrEqual(MIN_SPOTS_BY_MAP[id] ?? MIN_SPOTS);
  });
});

/** Arc length along road `from` where it first runs on top of road `onto` for good (the merge), or null. */
function mergeAt(from: World['paths'][number], onto: World['paths'][number]): number | null {
  let start: number | null = null;
  for (let d = 0; d <= from.length; d += 4) {
    const [x, y] = from.pointAt(d);
    if (distanceToPath(onto, x, y) < 8) {
      if (start === null) start = d;
    } else {
      start = null;
    }
  }
  return start;
}

describe('the six later maps are each built differently', () => {
  const worldOf = (id: string): World => new World(data, id, 'easy');
  const spotsOf = (world: World): { x: number; y: number }[] => {
    const out: { x: number; y: number }[] = [];
    const area = world.map.playArea;
    for (let y = area.y + 28; y <= area.y + area.height - 28; y += 20) {
      for (let x = area.x + 28; x <= area.x + area.width - 28; x += 20) if (canPlace(world, squirrel!, x, y)) out.push({ x, y });
    }
    return out;
  };

  test('Twilight Garden: the road spirals inward and the treehouse stands in the middle, so friends there reach every lap', () => {
    const world = worldOf('twilight_garden');
    const road = world.paths[0]!;
    const end = road.pointAt(road.length);
    const area = world.map.playArea;
    expect(Math.abs(end[0] - (area.x + area.width / 2))).toBeLessThan(120);
    expect(Math.abs(end[1] - (area.y + area.height / 2))).toBeLessThan(120);
    // Walking up from the centre crosses the road once for every lap above it.
    let crossings = 0;
    let was = false;
    for (let y = end[1] - 40; y >= area.y; y -= 4) {
      const near = distanceToPath(road, end[0], y) < world.map.trackWidth / 2;
      if (near && !was) crossings += 1;
      was = near;
    }
    expect(crossings).toBeGreaterThanOrEqual(2);
    // A long road, laps closer together than the whole board.
    expect(road.length).toBeGreaterThan(5000);
  });

  test('Sandy Shore: the road comes in from the right, the treehouse is on the left, and the sea fills the bottom', () => {
    const world = worldOf('sandy_shore');
    const road = world.paths[0]!;
    const start = road.pointAt(0);
    const end = road.pointAt(road.length);
    expect(start[0]).toBeGreaterThan(world.map.playArea.x + world.map.playArea.width);
    expect(end[0]).toBeLessThan(300);
    expect(world.map.water).toHaveLength(1);
    const sea = world.map.water[0]!;
    const xs = sea.map((p) => p[0]);
    expect(Math.min(...xs)).toBeLessThanOrEqual(0);
    expect(Math.max(...xs)).toBeGreaterThanOrEqual(world.map.playArea.x + world.map.playArea.width);
    expect(Math.max(...sea.map((p) => p[1]))).toBeGreaterThanOrEqual(world.map.playArea.y + world.map.playArea.height);
    // It hugs the shore without touching it, and the room to build is mostly on the land side.
    let nearest = Infinity;
    for (let d = 0; d <= road.length; d += 8) {
      const [x, y] = road.pointAt(d);
      for (const [sx, sy] of sea) if (Math.abs(sx - x) < 80) nearest = Math.min(nearest, Math.abs(sy - y));
    }
    expect(nearest).toBeGreaterThan(world.map.trackWidth / 2);
    expect(nearest).toBeLessThan(220);
    const roadTop = Math.min(...Array.from({ length: Math.ceil(road.length / 8) }, (_, n) => road.pointAt(n * 8)[1]));
    const spots = spotsOf(world);
    expect(spots.filter((p) => p.y < roadTop + 200).length / spots.length).toBeGreaterThan(0.8);
    expect(world.map.blockers.filter((b) => b.kind === 'pond').length).toBeGreaterThanOrEqual(3);
  });

  test('Mushroom Hollow: one road splits into three parallel lanes around two islands, and they rejoin before the treehouse', () => {
    const world = worldOf('mushroom_hollow');
    expect(world.paths).toHaveLength(3);
    const ends = world.paths.map((road) => road.pointAt(road.length));
    for (const end of ends) expect(Math.hypot(end[0] - ends[0]![0], end[1] - ends[0]![1])).toBeLessThan(1);
    // Head and tail are shared; in the middle the lanes are a lane-width apart (at least 250), top to middle to bottom.
    const mid = 760;
    const at = (index: number): number => {
      const road = world.paths[index]!;
      let best = 0;
      let found = 1e9;
      for (let d = 0; d <= road.length; d += 4) {
        const [x, y] = road.pointAt(d);
        if (Math.abs(x - mid) < found) {
          found = Math.abs(x - mid);
          best = y;
        }
      }
      return best;
    };
    const lanes = [0, 1, 2].map(at).sort((a, b) => a - b);
    expect(lanes[1]! - lanes[0]!).toBeGreaterThan(250);
    expect(lanes[2]! - lanes[1]!).toBeGreaterThan(250);
    expect(world.map.blockers.filter((b) => b.id.startsWith('island'))).toHaveLength(2);
    // Gloops cycle through the three lanes by spawn order.
    const lanesUsed = new Set<number>();
    const round = { round: 61, groups: [{ enemy: 'berry', count: 6, start: 0, end: 1 }] };
    const play = new World({ ...data, rounds: [...data.rounds.filter((r) => r.round !== 61), round] }, 'mushroom_hollow', 'easy');
    play.dispatch({ type: 'startRound' });
    for (let n = 0; n < 120; n++) play.tick(1 / 60);
    for (const index of play.enemies.aliveIndices) lanesUsed.add(play.enemies.pathIndex[index]!);
    expect([...lanesUsed].sort()).toEqual([0, 1, 2]);
  });

  test('Berry Orchard: one road from the left edge and one from the right meet in the middle and run on to the treehouse at the bottom centre', () => {
    const world = worldOf('berry_orchard');
    const [left, right] = world.paths as [World['paths'][number], World['paths'][number]];
    expect(left.pointAt(0)[0]).toBeLessThan(0);
    expect(right.pointAt(0)[0]).toBeGreaterThan(world.map.playArea.x + world.map.playArea.width);
    const merge = mergeAt(right, left);
    expect(merge).not.toBeNull();
    expect(right.length - merge!).toBeGreaterThan(300);
    const end = left.pointAt(left.length);
    expect(Math.abs(end[0] - 680)).toBeLessThan(120);
    expect(end[1]).toBeGreaterThan(1000);
    // Before they meet the two arms are far apart.
    const a = left.pointAt(100);
    expect(distanceToPath(right, a[0], a[1])).toBeGreaterThan(600);
  });

  test('Rocky Canyon: one long road through a canyon walled with rock, from the top edge to the bottom right, with few places to build', () => {
    const world = worldOf('rocky_canyon');
    const road = world.paths[0]!;
    const end = road.pointAt(road.length);
    expect(road.pointAt(0)[1]).toBeLessThan(0);
    expect(end[0]).toBeGreaterThan(1000);
    expect(end[1]).toBeGreaterThan(900);
    expect(road.length).toBeGreaterThan(3000);
    const rocks = world.map.blockers.filter((b) => b.kind === 'rock');
    expect(rocks.length).toBeGreaterThanOrEqual(15);
    const spots = spotsOf(world).length;
    expect(spots).toBeGreaterThanOrEqual(150);
    expect(spots).toBeLessThan(spotsOf(worldOf('meadow')).length / 2);
  });

  test('Cloud Castle: three entrances (left, top, bottom) merge in two stages into one road to the treehouse on the right', () => {
    const world = worldOf('cloud_castle');
    const [left, top, bottom] = world.paths as [World['paths'][number], World['paths'][number], World['paths'][number]];
    const first = mergeAt(top, left);
    const second = mergeAt(bottom, left);
    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    // Along the left road, the top road joins first and the bottom road joins later.
    const where = (road: typeof left, d: number): [number, number] => road.pointAt(d);
    const mergeOne = where(top, first!);
    const mergeTwo = where(bottom, second!);
    expect(mergeTwo[0]).toBeGreaterThan(mergeOne[0] + 150);
    expect(top.length - first!).toBeGreaterThan(top.length * 0.2);
    expect(bottom.length - second!).toBeGreaterThan(300);
    const end = left.pointAt(left.length);
    expect(end[0]).toBeGreaterThan(1100);
    expect(left.pointAt(0)[0]).toBeLessThan(0);
  });
});
