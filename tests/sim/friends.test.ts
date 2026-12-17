import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import type { RoundDef } from '../../src/data/schema';
import { STEP } from '../../src/sim/loop';
import { spawnOne } from '../../src/sim/systems/spawn';
import { World } from '../../src/sim/world';

const data = loadGameData();

function meadow(options?: { seeds?: number; hearts?: number; rounds?: RoundDef[] }): World {
  const source = options?.rounds ? { ...data, rounds: options.rounds } : data;
  return new World(source, 'meadow', 'easy', {
    seeds: options?.seeds,
    hearts: options?.hearts,
  });
}

function place(world: World, towerId: string, x: number, y: number): void {
  const result = world.dispatch({ type: 'placeTower', towerId, x, y });
  expect(result, `${towerId} at ${x},${y}`).toEqual({ ok: true, towerUid: expect.any(Number) });
}

function run(world: World, seconds: number): void {
  const steps = Math.ceil(seconds / STEP);
  for (let n = 0; n < steps && world.phase === 'running'; n++) world.tick(STEP);
}

function pathDistanceNear(world: World, x: number, y: number): number {
  let best = 0;
  let bestDist = Infinity;
  const length = Math.floor(world.path.length);
  for (let distance = 0; distance <= length; distance += 2) {
    const point = world.path.pointAt(distance);
    const gap = Math.hypot(point[0] - x, point[1] - y);
    if (gap < bestDist) {
      bestDist = gap;
      best = distance;
    }
  }
  return best;
}

test('three acorn squirrels clear easy round 1 with no leaks', () => {
  const world = meadow();
  place(world, 'acorn_squirrel', 500, 360);
  place(world, 'acorn_squirrel', 700, 360);
  place(world, 'acorn_squirrel', 900, 360);
  expect(world.dispatch({ type: 'startRound' }).ok).toBe(true);
  run(world, 90);
  const leaks = world.events.filter((event) => event.type === 'enemyLeaked');
  const popped = world.events.filter((event) => event.type === 'enemyPopped' && event.enemyId === 'berry');
  expect(world.phase, `hearts ${world.hearts}, leaks ${leaks.length}, popped ${popped.length}`).toBe('idle');
  expect(leaks).toHaveLength(0);
  expect(world.hearts).toBe(200);
  expect(popped).toHaveLength(20);
  expect(world.enemies.count).toBe(0);
});

test('a thunderclap bear pops berries and never pops shadows', () => {
  const berries = meadow({
    seeds: 1000,
    rounds: [{ round: 1, groups: [{ enemy: 'berry', count: 8, start: 0, end: 3 }] }],
  });
  place(berries, 'thunderclap_bear', 500, 360);
  expect(berries.dispatch({ type: 'startRound' }).ok).toBe(true);
  run(berries, 80);
  const berryPops = berries.events.filter((event) => event.type === 'enemyPopped' && event.enemyId === 'berry');
  expect(berryPops.length).toBeGreaterThan(0);

  const shadows = meadow({
    seeds: 1000,
    hearts: 100000,
    rounds: [{ round: 1, groups: [{ enemy: 'shadow', count: 6, start: 0, end: 2 }] }],
  });
  place(shadows, 'thunderclap_bear', 500, 360);
  expect(shadows.dispatch({ type: 'startRound' }).ok).toBe(true);
  run(shadows, 80);
  const shadowPops = shadows.events.filter((event) => event.type === 'enemyPopped');
  expect(shadowPops).toHaveLength(0);
});

test('a honey bee slows a berry to half speed for 4 seconds and pays nothing', () => {
  const world = meadow();
  place(world, 'honey_bee', 500, 360);
  const seeds = world.seeds;
  world.phase = 'running';
  const distance = pathDistanceNear(world, 500, 360);
  const index = spawnOne(world, 'berry', {});
  const pool = world.enemies;
  pool.distance[index] = distance;
  const point = world.path.pointAt(distance);
  pool.x[index] = point[0];
  pool.y[index] = point[1];

  const limit = Math.ceil(5 / STEP);
  for (let n = 0; n < limit && pool.slowFactor[index] === 1; n++) world.tick(STEP);
  expect(pool.alive[index]).toBe(1);
  expect(pool.slowFactor[index]).toBe(0.5);
  expect(pool.slowUntil[index]! - world.time).toBeCloseTo(4 - STEP, 5);
  expect(world.seeds).toBe(seeds);
  expect(world.events.some((event) => event.type === 'enemyPopped')).toBe(false);

  const start = pool.distance[index]!;
  const startTime = world.time;
  const travel = Math.ceil(6 / STEP);
  for (let n = 0; n < travel && pool.distance[index]! < start + 200; n++) world.tick(STEP);
  const elapsed = world.time - startTime;
  const unslowed = 200 / 120;
  expect(pool.distance[index]! - start).toBeGreaterThanOrEqual(200);
  expect(elapsed).toBeGreaterThan(unslowed * 1.85);
  expect(elapsed).toBeLessThan(unslowed * 2.15);
});

test('a snowball penguin pulse slows to 0.4 for 1.5 seconds and pops one layer', () => {
  const world = meadow({ seeds: 1000 });
  place(world, 'snowball_penguin', 500, 360);
  world.phase = 'running';
  const near = pathDistanceNear(world, 500, 360);
  const far = near + 400;
  const pool = world.enemies;
  const blueberry = world.enemyIndexById.get('blueberry');
  const clay = world.enemyIndexById.get('clay');
  if (blueberry === undefined || clay === undefined) throw new Error('missing enemy');

  for (let n = 0; n < 8; n++) spawnOne(world, 'blueberry', {}, near);
  const clayIndex = spawnOne(world, 'clay', {}, near);
  const outsider = spawnOne(world, 'blueberry', {}, far);

  world.tick(STEP);

  expect(pool.slowFactor[clayIndex]).toBeCloseTo(0.4, 5);
  expect(pool.slowUntil[clayIndex]! - world.time).toBeCloseTo(1.5 - STEP, 5);
  expect(pool.hp[clayIndex]).toBe(9);
  expect(pool.type[clayIndex]).toBe(clay);
  const kinds = pool.aliveIndices.map((index) => world.enemyList[pool.type[index]!]!.id);
  expect(kinds.filter((id) => id === 'berry')).toHaveLength(8);
  expect(kinds.filter((id) => id === 'blueberry')).toEqual(['blueberry']);
  expect(kinds.filter((id) => id === 'clay')).toHaveLength(1);
  expect(pool.alive[outsider]).toBe(1);
  expect(pool.type[outsider]).toBe(blueberry);
  expect(pool.hp[outsider]).toBe(1);
});

test('a porcupine pal fires 8 quills only when a berry is in range', () => {
  const quiet = meadow({ seeds: 1000 });
  place(quiet, 'porcupine_pal', 500, 360);
  quiet.phase = 'running';
  for (let n = 0; n < 10; n++) quiet.tick(STEP);
  expect(quiet.events.some((event) => event.type === 'towerFired')).toBe(false);
  expect(quiet.projectiles.count).toBe(0);

  const world = meadow({ seeds: 1000 });
  place(world, 'porcupine_pal', 500, 360);
  world.phase = 'running';
  const distance = pathDistanceNear(world, 500, 360);
  const index = spawnOne(world, 'berry', {}, distance);
  const before = world.events.length;
  world.tick(STEP);
  const fired = world.events.slice(before).filter((event) => event.type === 'towerFired');
  const hits = world.events.slice(before).filter((event) => event.type === 'projectileHit');
  expect(fired).toHaveLength(1);
  expect(fired[0]).toMatchObject({ kind: 'ring' });
  expect(world.projectiles.count + hits.length).toBe(8);
  expect(world.enemies.alive[index] === 1 || hits.length > 0).toBe(true);
});
