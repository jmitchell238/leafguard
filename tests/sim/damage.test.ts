import { expect, test } from 'vitest';
import type { EnemyMods } from '../../src/data/schema';
import { loadGameData } from '../../src/data/load';
import { applyHit } from '../../src/sim/damage';
import { STEP } from '../../src/sim/loop';
import { MOD_HELMET, MOD_SNEAKY } from '../../src/sim/pools';
import { currentRbe } from '../../src/sim/stats';
import { spawnOne } from '../../src/sim/systems/spawn';
import type { Hit } from '../../src/sim/types';
import { World } from '../../src/sim/world';

function poke(damage: number, extra: Partial<Hit> = {}): Hit {
  return {
    damage,
    damageType: 'poke',
    slowFactor: 1,
    slowDuration: 0,
    slowsBlimps: false,
    blimpBonus: 0,
    seesSneaky: true,
    ...extra,
  };
}

function ids(world: World): string[] {
  return world.enemies.aliveIndices.map((index) => world.enemyList[world.enemies.type[index]!]!.id);
}

function spawn(world: World, id: string, mods: EnemyMods = {}): number {
  const index = spawnOne(world, id, mods);
  expect(index).toBeGreaterThanOrEqual(0);
  return index;
}

test('one poke on a bubblegum leaves a lemon and pays 1 seed', () => {
  const world = new World(loadGameData(), 'meadow', 'normal');
  const index = spawn(world, 'bubblegum');
  applyHit(world, index, poke(1));
  expect(ids(world)).toEqual(['lemon']);
  expect(world.seeds).toBe(651);
});

test('three poke damage on a bubblegum leaves one blueberry and pays 3', () => {
  const world = new World(loadGameData(), 'meadow', 'normal');
  const index = spawn(world, 'bubblegum');
  applyHit(world, index, poke(3));
  expect(ids(world)).toEqual(['blueberry']);
  expect(world.seeds).toBe(653);
});

test('five separate pokes remove a bubblegum and pay 5', () => {
  const world = new World(loadGameData(), 'meadow', 'normal');
  let index = spawn(world, 'bubblegum');
  for (let n = 0; n < 5; n++) {
    applyHit(world, index, poke(1));
    index = world.enemies.aliveIndices[0] ?? -1;
  }
  expect(world.enemies.count).toBe(0);
  expect(world.seeds).toBe(655);
});

test('boom ignores a shadow and one poke leaves two bubblegum', () => {
  const world = new World(loadGameData(), 'meadow', 'normal');
  const index = spawn(world, 'shadow');
  applyHit(world, index, poke(1, { damageType: 'boom' }));
  expect(ids(world)).toEqual(['shadow']);
  expect(world.seeds).toBe(650);
  applyHit(world, index, poke(1));
  expect(ids(world).sort()).toEqual(['bubblegum', 'bubblegum']);
  expect(world.seeds).toBe(651);
});

test('clay pops into two bubblegum and a helmet clay needs 20', () => {
  const world = new World(loadGameData(), 'meadow', 'normal');
  const clay = spawn(world, 'clay');
  applyHit(world, clay, poke(10));
  expect(ids(world).sort()).toEqual(['bubblegum', 'bubblegum']);
  expect(world.seeds).toBe(653);
  const helmet = spawn(world, 'clay', { helmet: true });
  expect(world.enemies.hp[helmet]).toBe(20);
  applyHit(world, helmet, poke(19));
  expect(world.enemyList[world.enemies.type[helmet]!]!.id).toBe('clay');
  applyHit(world, helmet, poke(1));
  expect(ids(world).filter((id) => id === 'bubblegum')).toHaveLength(4);
});

test('blimp hit points follow difficulty', () => {
  const normal = new World(loadGameData(), 'meadow', 'normal');
  const easy = new World(loadGameData(), 'meadow', 'easy');
  expect(normal.enemies.hp[spawn(normal, 'jelly_blimp')]).toBe(150);
  expect(easy.enemies.hp[spawn(easy, 'jelly_blimp')]).toBe(105);
});

test('sneaky and helmet mods are inherited only when the child allows them', () => {
  const world = new World(loadGameData(), 'meadow', 'normal');
  const shadow = spawn(world, 'shadow', { sneaky: true });
  applyHit(world, shadow, poke(1));
  expect(world.enemies.count).toBe(2);
  for (const index of world.enemies.aliveIndices) {
    expect(world.enemyList[world.enemies.type[index]!]!.id).toBe('bubblegum');
    expect(world.enemies.mods[index]! & MOD_SNEAKY).toBe(MOD_SNEAKY);
  }
  const blimp = spawn(world, 'jelly_blimp', { helmet: true });
  applyHit(world, blimp, poke(world.enemies.hp[blimp]!));
  const clays = world.enemies.aliveIndices.filter(
    (index) => world.enemyList[world.enemies.type[index]!]!.id === 'clay',
  );
  expect(clays).toHaveLength(4);
  for (const index of clays) expect(world.enemies.mods[index]! & MOD_HELMET).toBe(MOD_HELMET);
  const helmetClay = clays[0]!;
  applyHit(world, helmetClay, poke(world.enemies.hp[helmetClay]!));
  const fresh = world.enemies.aliveIndices.filter((index) => world.enemies.hp[index] === 1);
  const bubble = fresh.find((index) => world.enemyList[world.enemies.type[index]!]!.id === 'bubblegum');
  expect(bubble).toBeDefined();
  expect(world.enemies.mods[bubble!]! & MOD_HELMET).toBe(0);
});

test('a bouncy lime regrows to lime and stops there', () => {
  const world = new World(loadGameData(), 'meadow', 'normal');
  const index = spawn(world, 'lime', { bouncy: true });
  applyHit(world, index, poke(1));
  const child = world.enemies.aliveIndices[0]!;
  expect(world.enemyList[world.enemies.type[child]!]!.id).toBe('blueberry');
  const started = world.time;
  while (world.time < started + 3 - 1e-9) world.tick(STEP);
  expect(world.enemyList[world.enemies.type[child]!]!.id).toBe('lime');
  const again = world.time;
  while (world.time < again + 3 - 1e-9) world.tick(STEP);
  expect(world.enemyList[world.enemies.type[child]!]!.id).toBe('lime');
});

test('slow halves speed for 4 seconds and skips blimps unless allowed', () => {
  const world = new World(loadGameData(), 'meadow', 'easy');
  const berry = spawn(world, 'berry');
  applyHit(world, berry, poke(0, { slowFactor: 0.5, slowDuration: 4 }));
  world.tick(STEP);
  expect(world.enemies.distance[berry]).toBeCloseTo(120 * 0.5 * STEP, 5);
  while (world.time < 4 - 1e-9) world.tick(STEP);
  const before = world.enemies.distance[berry]!;
  world.tick(STEP);
  expect(world.enemies.distance[berry]! - before).toBeCloseTo(120 * STEP, 5);

  const blimp = spawn(world, 'jelly_blimp');
  const at = world.enemies.distance[blimp]!;
  applyHit(world, blimp, poke(0, { slowFactor: 0.5, slowDuration: 4 }));
  world.tick(STEP);
  expect(world.enemies.distance[blimp]! - at).toBeCloseTo(84 * STEP, 5);
  const slowed = spawn(world, 'jelly_blimp');
  const from = world.enemies.distance[slowed]!;
  applyHit(world, slowed, poke(0, { slowFactor: 0.5, slowDuration: 4, slowsBlimps: true }));
  world.tick(STEP);
  expect(world.enemies.distance[slowed]! - from).toBeCloseTo(84 * 0.5 * STEP, 5);
});

test('current RBE matches full enemies and a damaged lime', () => {
  const data = loadGameData();
  const world = new World(data, 'meadow', 'normal');
  const expected: Record<string, number> = {
    berry: 1,
    blueberry: 2,
    lime: 3,
    lemon: 4,
    bubblegum: 5,
    shadow: 11,
    clay: 20,
    jelly_blimp: 230,
    // The four bosses: one layer each, so full health is their whole value.
    big_berry: 80,
    pumpkin_pudding: 180,
    grape_gulper: 210,
    king_jelly: 100,
    // The five later bosses.
    shell_shock: 800,
    spore_splat: 950,
    petal_puff: 800,
    rocky_roll: 1300,
    storm_squish: 350,
  };
  for (const def of data.enemies) {
    const index = spawn(world, def.id);
    const rbe = currentRbe(def, 0, world.enemies.hp[index]!, world.blimpHpMult, world.enemiesById);
    expect(rbe).toBe(expected[def.id]);
  }
  const lime = spawn(world, 'lime');
  applyHit(world, lime, poke(1));
  const blueberry = world.enemies.aliveIndices.find(
    (index) => world.enemyList[world.enemies.type[index]!]!.id === 'blueberry' && world.enemies.hp[index] === 1,
  );
  expect(blueberry).toBeDefined();
  const def = world.enemyList[world.enemies.type[blueberry!]!]!;
  expect(currentRbe(def, 0, world.enemies.hp[blueberry!]!, world.blimpHpMult, world.enemiesById)).toBe(2);
});
