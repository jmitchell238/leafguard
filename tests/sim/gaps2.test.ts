import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import type { AttackDef, TargetMode } from '../../src/data/schema';
import { fireArc, fireStraight } from '../../src/sim/systems/attack';
import { regrowEnemies } from '../../src/sim/systems/regrow';
import { spawnOne } from '../../src/sim/systems/spawn';
import { pickTarget } from '../../src/sim/systems/target';
import { World } from '../../src/sim/world';
import { roadRanges } from '../../src/render/map/junctions';
import { bake } from '../../src/sim/path';

const data = loadGameData();
const emptyData = { ...data, rounds: data.rounds.map((r) => ({ round: r.round, groups: [] })) };

test('every aim rule picks the same gloop whatever order the gloops were made in', () => {
  const orders: number[][] = [[100, 200, 300], [300, 200, 100], [200, 300, 100], [200, 100, 300]];
  const expected: Record<TargetMode, number> = { first: 300, last: 100, close: 200, strong: 300 };
  for (const order of orders) {
    for (const mode of ['first', 'last', 'close', 'strong'] as const) {
      const game = new World(data, 'meadow', 'easy');
      const byDistance = new Map<number, number>();
      for (const distance of order) byDistance.set(distance, spawnOne(game, 'berry', {}, distance));
      const spot = game.path.pointAt(200);
      game.hash.rebuild(game.enemies);
      const got = pickTarget(game, spot[0], spot[1], 400, mode, 'poke', false, game.hash, []);
      expect(got, `${mode} ${order.join(',')}`).toBe(byDistance.get(expected[mode]));
    }
  }
});

test('close breaks a tie by the one further along the road', () => {
  const game = new World(data, 'meadow', 'easy');
  const a = spawnOne(game, 'berry', {}, 150);
  const b = spawnOne(game, 'berry', {}, 150);
  game.enemies.x[a] = 500;
  game.enemies.y[a] = 400;
  game.enemies.x[b] = 500;
  game.enemies.y[b] = 400;
  game.enemies.distance[b] = 160;
  game.hash.rebuild(game.enemies);
  expect(pickTarget(game, 500, 400, 100, 'close', 'poke', false, game.hash, [])).toBe(b);
});

const squirrel = data.towers[0]!;

function fire(kind: 'straight' | 'arc', over: Partial<AttackDef>): { game: World; angles: number[] } {
  const game = new World(emptyData, 'meadow', 'easy');
  const target = spawnOne(game, 'berry', {}, 200);
  game.hash.rebuild(game.enemies);
  const attack = { ...squirrel.baseAttack, ...over };
  const here = game.path.pointAt(200);
  const x = here[0] - 150;
  const y = here[1];
  if (kind === 'straight') fireStraight(game, attack, x, y, 1, target);
  else fireArc(game, attack, x, y, 1, target);
  const angles: number[] = [];
  const shots = game.projectiles;
  for (const index of shots.aliveIndices) angles.push(Math.atan2(shots.vy[index]!, shots.vx[index]!) * (180 / Math.PI));
  return { game, angles };
}

test('a fan of straight shots spreads evenly around the aim line, one shot goes straight', () => {
  const one = fire('straight', { count: 1, spreadDeg: 20 });
  expect(one.angles).toHaveLength(1);
  const three = fire('straight', { count: 3, spreadDeg: 20 });
  expect(three.angles).toHaveLength(3);
  const sorted = [...three.angles].sort((a, b) => a - b);
  expect(sorted[1]! - sorted[0]!).toBeCloseTo(20, 3);
  expect(sorted[2]! - sorted[1]!).toBeCloseTo(20, 3);
  expect(sorted[1]).toBeCloseTo(one.angles[0]!, 0);
});

test('lobbed shells with a count of two or more land scattered around the aim point, one lands on it', () => {
  const single = fire('arc', { count: 1 });
  expect(single.game.projectiles.count).toBe(1);
  const triple = fire('arc', { count: 3 });
  expect(triple.game.projectiles.count).toBe(3);
  const unique = new Set(triple.angles.map((a) => a.toFixed(3)));
  expect(unique.size).toBe(3);
  expect(fire('arc', { count: 0 }).game.projectiles.count).toBe(1);
});

test('a gloop whose next layer is missing from the lookup stops regrowing instead of crashing', () => {
  const game = new World(emptyData, 'meadow', 'easy');
  const low = data.enemies.find((e) => e.regrowInto)!;
  const index = spawnOne(game, low.id, { bouncy: true }, 10, game.enemyIndexById.get(low.regrowInto!)!);
  game.enemyIndexById.delete(low.regrowInto!);
  game.enemies.regrowTimer[index] = 0.1;
  regrowEnemies(game, 1);
  expect(game.enemies.regrowTimer[index]).toBe(-1);
  expect(game.enemies.type[index]).toBe(game.enemyIndexById.get(low.id));
});

test('roads: one road is drawn whole with no junctions, a fork is drawn once and joined by a junction', () => {
  const solo = roadRanges([bake([[0, 0], [300, 0]], 0.5)]);
  expect(solo.ranges).toHaveLength(1);
  expect(solo.junctions).toHaveLength(0);
  const trunk = bake([[0, 0], [300, 0]], 0.5);
  const branch = bake([[0, 0], [150, 0], [300, 200]], 0.5);
  const fork = roadRanges([trunk, branch]);
  expect(fork.ranges[0]).toMatchObject({ path: 0, start: 0 });
  const second = fork.ranges.filter((r) => r.path === 1);
  expect(second.length).toBeGreaterThan(0);
  expect(second[0]!.start).toBeGreaterThan(0);
  expect(fork.junctions.length).toBeGreaterThan(0);
  for (const j of fork.junctions) expect(Number.isFinite(j.angle)).toBe(true);
  // an identical second road adds nothing
  expect(roadRanges([trunk, bake([[0, 0], [300, 0]], 0.5)]).ranges).toHaveLength(1);
});

test('every real map draws its first road whole and every road range is inside its road', () => {
  for (const map of data.maps) {
    const roads = map.paths.map((p) => bake(p.points as [number, number][], p.tension));
    const { ranges } = roadRanges(roads);
    expect(ranges[0]).toMatchObject({ path: 0, start: 0 });
    for (const r of ranges) {
      expect(r.start).toBeGreaterThanOrEqual(0);
      expect(r.end).toBeLessThanOrEqual(roads[r.path]!.length + 1e-6);
      expect(r.end).toBeGreaterThan(r.start);
    }
    // every road is drawn somewhere (a fork is not dropped)
    for (let n = 0; n < roads.length; n++) expect(ranges.some((r) => r.path === n)).toBe(true);
  }
});

test('Last picks the earliest gloop even when a later one is found first in the search', () => {
  const game = new World(data, 'meadow', 'easy');
  const late = spawnOne(game, 'berry', {}, 300);
  const early = spawnOne(game, 'berry', {}, 100);
  for (const [index, x, y] of [[late, 100, 100], [early, 140, 100]] as const) {
    game.enemies.x[index] = x;
    game.enemies.y[index] = y;
  }
  game.hash.rebuild(game.enemies);
  expect(pickTarget(game, 120, 100, 300, 'last', 'poke', false, game.hash, [])).toBe(early);
  // and with the cells the other way round
  game.enemies.x[late] = 140;
  game.enemies.x[early] = 100;
  game.hash.rebuild(game.enemies);
  expect(pickTarget(game, 120, 100, 300, 'last', 'poke', false, game.hash, [])).toBe(early);
  expect(pickTarget(game, 120, 100, 300, 'first', 'poke', false, game.hash, [])).toBe(late);
});
