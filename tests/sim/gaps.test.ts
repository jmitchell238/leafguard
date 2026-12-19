import { expect, test } from 'vitest';
import { stored } from '../save/stored';
import { loadGameData } from '../../src/data/load';
import { circleTouchesPolygon, distanceToPath } from '../../src/sim/geometry';
import { layerHpOf } from '../../src/sim/damage';
import { bake } from '../../src/sim/path';
import { mulberry32 } from '../../src/sim/rng';
import { pickReward } from '../../src/sim/earn';
import { EnemyPool, ProjectilePool } from '../../src/sim/pools';
import { bossSchedule, spawnOne } from '../../src/sim/systems/spawn';
import { REGROW_SECONDS, regrowEnemies } from '../../src/sim/systems/regrow';
import { World } from '../../src/sim/world';
import { animalAtlasFiles, animalById, ANIMALS } from '../../src/render/anim/animalDefs';
import { createSaveStore } from '../../src/save/saveStore';
import { defaultSave } from '../../src/save/types';

const data = loadGameData();

test('a baked path with no points or one point does not move anything', () => {
  const none = bake([], 0.5);
  expect(none.length).toBe(0);
  expect(none.pointAt(10)).toEqual([0, 0]);
  const one = bake([[5, 6]], 0.5);
  expect(one.length).toBe(0);
  expect(one.pointAt(99)).toEqual([5, 6]);
  expect(distanceToPath(one, 8, 10)).toBe(5);
});

test('a baked path clamps before its start and past its end and measures a straight line', () => {
  const line = bake([[0, 0], [100, 0]], 0.5);
  expect(line.length).toBeCloseTo(100, 0);
  expect(line.pointAt(-5)).toEqual([0, 0]);
  expect(line.pointAt(1e6)[0]).toBeCloseTo(100);
  expect(distanceToPath(line, 50, 30)).toBeCloseTo(30, 0);
});

test('a circle touches a polygon when it overlaps, is inside, or the polygon is inside it', () => {
  const square = [[0, 0], [100, 0], [100, 100], [0, 100]] as [number, number][];
  expect(circleTouchesPolygon(50, 50, 5, square)).toBe(true);
  expect(circleTouchesPolygon(110, 50, 15, square)).toBe(true);
  expect(circleTouchesPolygon(130, 50, 15, square)).toBe(false);
  expect(circleTouchesPolygon(50, 50, 500, square)).toBe(true);
});

test('the seeded random is repeatable, between 0 and 1, and differs by seed', () => {
  const a = mulberry32(7);
  const b = mulberry32(7);
  const seq = Array.from({ length: 50 }, () => a());
  expect(seq).toEqual(Array.from({ length: 50 }, () => b()));
  for (const v of seq) {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  }
  expect(mulberry32(8)()).not.toBe(seq[0]);
});

test('pickReward is uniform over the ids, safe at the very top of the range and empty-safe', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  expect(pickReward([], () => 0.5)).toBeNull();
  expect(pickReward(ids, () => 0)).toBe('a');
  expect(pickReward(ids, () => 0.999999)).toBe('e');
  expect(pickReward(ids, () => 1)).toBe('e');
  expect(pickReward(ids, () => 0.2)).toBe('b');
  const rng = mulberry32(3);
  const seen = new Set<string>();
  for (let n = 0; n < 200; n++) seen.add(pickReward(ids, rng)!);
  expect(seen.size).toBe(5);
});

test('layerHpOf is 0 for an unknown gloop and positive for a real one, helmets are tougher', () => {
  const world = new World(data, 'meadow', 'easy');
  expect(layerHpOf(world, 'nope', 0)).toBe(0);
  const plain = layerHpOf(world, 'berry', 0);
  expect(plain).toBeGreaterThan(0);
  expect(layerHpOf(world, 'berry', 4)).toBeGreaterThan(plain);
});

test('an unknown command or an unknown friend is refused, not a crash', () => {
  const world = new World(data, 'meadow', 'easy');
  expect(world.dispatch({ type: 'setTargetMode', towerUid: 99, mode: 'first' })).toEqual({ ok: false, reason: 'unknown_tower' });
  expect(world.dispatch({ type: 'setSpeed', speed: 2 })).toEqual({ ok: true });
  expect(world.speed).toBe(2);
  expect(world.dispatch({ type: 'setAutoStart', on: true })).toEqual({ ok: true });
  expect(world.dispatch({ type: 'bogus' } as never).ok).toBe(false);
  expect(world.dispatch({ type: 'moveFriend', towerUid: 99, x: 1, y: 1 })).toEqual({ ok: false, reason: 'unknown_tower' });
});

test('spawnOne refuses an unknown gloop and a full pool, and clamps a negative distance', () => {
  const world = new World({ ...data, rounds: data.rounds.map((r) => ({ round: r.round, groups: [] })) }, 'meadow', 'easy');
  expect(spawnOne(world, 'nope', {})).toBe(-1);
  const index = spawnOne(world, 'berry', {}, -50);
  expect(world.enemies.distance[index]).toBe(0);
  const pool = new EnemyPool();
  for (let n = 0; n < pool.capacity; n++) expect(pool.alloc()).toBeGreaterThanOrEqual(0);
  expect(pool.alloc()).toBe(-1);
  pool.free(5);
  expect(pool.alloc()).toBe(5);
  const shots = new ProjectilePool();
  for (let n = 0; n < shots.capacity; n++) expect(shots.alloc()).toBeGreaterThanOrEqual(0);
  expect(shots.alloc()).toBe(-1);
});

test('bossSchedule: a single boss joins the last-starting group part-way through, plus its delay; a list is sorted by time', () => {
  const world = new World(data, 'meadow', 'easy');
  const one = bossSchedule({ round: 1, groups: [{ enemy: 'berry', count: 1, start: 0, end: 12 }], boss: 'big_berry' }, world);
  const def = world.enemiesById.get('big_berry')!.boss!;
  expect(one).toEqual([{ id: 'big_berry', at: 12 * def.joinsLastGroupAt + def.arrivalDelay }]);
  // The anchor is the group that starts latest, not the one that ends latest.
  const late = bossSchedule(
    { round: 1, groups: [{ enemy: 'berry', count: 1, start: 0, end: 30 }, { enemy: 'berry', count: 5, start: 10, end: 20 }], boss: 'big_berry' },
    world,
  );
  expect(late).toEqual([{ id: 'big_berry', at: 10 + 10 * def.joinsLastGroupAt + def.arrivalDelay }]);
  const two = bossSchedule(
    { round: 1, groups: [{ enemy: 'berry', count: 1, start: 0, end: 5 }], bosses: [{ id: 'b', delay: 9 }, { id: 'a', delay: 2 }] } as never,
    world,
  );
  expect(two).toEqual([{ id: 'a', at: 2 }, { id: 'b', at: 9 }]);
  expect(bossSchedule({ round: 1, groups: [] }, world)).toEqual([]);
  expect(bossSchedule({ round: 1, groups: [], boss: 'not_a_boss' }, world)).toEqual([{ id: 'not_a_boss', at: 0 }]);
});

test('bouncy gloops grow back one layer when the timer runs out, and stop at their start layer', () => {
  const world = new World({ ...data, rounds: data.rounds.map((r) => ({ round: r.round, groups: [] })) }, 'meadow', 'easy');
  const low = data.enemies.find((e) => e.regrowInto);
  if (!low) throw new Error('no gloop regrows');
  const mid = data.enemiesById.get(low.regrowInto!)!;
  const lowIndex = world.enemyIndexById.get(low.id)!;
  const midIndex = world.enemyIndexById.get(mid.id)!;
  // grew from the middle layer down to the low one: its cap is the middle layer
  const index = spawnOne(world, low.id, { bouncy: true }, 100, midIndex);
  world.enemies.regrowTimer[index] = REGROW_SECONDS;
  regrowEnemies(world, REGROW_SECONDS - 1);
  expect(world.enemies.type[index]).toBe(lowIndex);
  regrowEnemies(world, 1.01);
  expect(world.enemies.type[index]).toBe(midIndex);
  expect(world.enemies.regrowTimer[index]).toBe(-1);
  // a gloop without the bouncy mark is left alone
  const plain = spawnOne(world, low.id, {}, 50);
  world.enemies.regrowTimer[plain] = 0;
  regrowEnemies(world, 10);
  expect(world.enemies.type[plain]).toBe(lowIndex);
});

test('a regrow timer that is off never ticks, and a gloop already at its cap stops regrowing', () => {
  const world = new World({ ...data, rounds: data.rounds.map((r) => ({ round: r.round, groups: [] })) }, 'meadow', 'easy');
  const bouncy = data.enemies.find((e) => e.regrowInto)!;
  const index = spawnOne(world, bouncy.id, { bouncy: true }, 10);
  world.enemies.regrowTimer[index] = -1;
  regrowEnemies(world, 100);
  expect(world.enemies.regrowTimer[index]).toBe(-1);
  world.enemies.regrowTimer[index] = 0.5;
  regrowEnemies(world, 1);
  expect(world.enemies.regrowTimer[index]).toBe(-1);
  expect(world.enemies.type[index]).toBe(world.enemyIndexById.get(bouncy.id));
});

test('animal helper lookups', () => {
  const first = ANIMALS[0]!;
  expect(animalById(first.id)).toBe(first);
  expect(animalById('nope')).toBeUndefined();
  expect(animalAtlasFiles('/leafguard/', first)).toEqual({
    png: `/leafguard/assets/anim/${first.file}.png`,
    json: `/leafguard/assets/anim/${first.file}.json`,
  });
});

test('the real save clock works: a first save writes at once', async () => {
  const values = new Map<string, unknown>();
  const store = createSaveStore(null, {
    get: async (k) => values.get(k),
    set: async (k, v) => void values.set(k, v),
  });
  const save = defaultSave();
  save.tutorialDone = true;
  store.save(save);
  await store.idle();
  expect((stored(values, 'save') as { tutorialDone: boolean }).tutorialDone).toBe(true);
  // a second save inside a second is queued with the real timer, and lands later
  const second = { ...save, tutorialDone: false };
  store.save(second);
  store.save({ ...second, tutorialDone: false });
  await new Promise((resolve) => setTimeout(resolve, 1100));
  await store.idle();
  expect((stored(values, 'save') as { tutorialDone: boolean }).tutorialDone).toBe(false);
});
