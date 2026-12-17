import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { STEP } from '../../src/sim/loop';
import { fromAutosave } from '../../src/sim/snapshot';
import { World } from '../../src/sim/world';

const data = loadGameData();

function run(world: World, seconds: number): void {
  const steps = Math.ceil(seconds / STEP);
  for (let n = 0; n < steps && world.phase === 'running'; n++) world.tick(STEP);
}

function fingerprint(world: World) {
  return {
    seeds: world.seeds,
    hearts: world.hearts,
    round: world.round,
    towers: world.towers.map((tower) => ({
      towerId: tower.towerId,
      x: tower.x,
      y: tower.y,
      tiers: [...tower.tiers],
      targetMode: tower.targetMode,
      paid: tower.paid,
      pierce: tower.attack.pierce,
    })),
  };
}

test('three rounds with friends restore into the same board', () => {
  const world = new World(data, 'meadow', 'easy', { hearts: 1_000_000, seeds: 5000 });
  for (const x of [500, 700, 900]) {
    const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x, y: 360 });
    expect(placed.ok).toBe(true);
  }
  const uid = world.towers[0]?.uid;
  if (uid === undefined) throw new Error('missing friend');
  expect(world.dispatch({ type: 'upgradeTower', towerUid: uid, path: 0 }).ok).toBe(true);
  for (let n = 0; n < 3; n++) {
    expect(world.dispatch({ type: 'startRound' }).ok).toBe(true);
    run(world, 90);
    expect(world.phase).toBe('idle');
  }
  expect(world.round).toBe(4);
  const restored = fromAutosave(world.autosave, data);
  expect(fingerprint(restored)).toEqual(fingerprint(world));

  expect(world.dispatch({ type: 'startRound' }).ok).toBe(true);
  expect(restored.dispatch({ type: 'startRound' }).ok).toBe(true);
  run(world, 90);
  run(restored, 90);
  expect(restored.hearts).toBe(world.hearts);
  expect(restored.seeds).toBe(world.seeds);
  expect(restored.phase).toBe(world.phase);
});

test('try round again puts back the friends from the start of the lost round', () => {
  const world = new World(
    {
      ...data,
      rounds: [{ round: 1, groups: [{ enemy: 'berry', count: 1, start: 0, end: 0, mods: { sneaky: true } }] }],
    },
    'meadow',
    'easy',
    { hearts: 1 },
  );
  const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  expect(placed.ok).toBe(true);
  expect(world.dispatch({ type: 'startRound' }).ok).toBe(true);
  run(world, 80);
  expect(world.phase).toBe('defeat');
  world.tryRoundAgain();
  expect(world.phase).toBe('idle');
  expect(world.round).toBe(1);
  expect(world.hearts).toBe(1);
  expect(world.towers).toHaveLength(1);
  expect(world.towers[0]?.towerId).toBe('acorn_squirrel');
  expect(world.enemies.count).toBe(0);
});

test('an autosave with an unknown friend throws', () => {
  const world = new World(data, 'meadow', 'easy');
  const save = world.autosave;
  save.towers.push({
    towerId: 'not_a_friend',
    x: 500,
    y: 360,
    tiers: [0, 0, 0],
    targetMode: 'first',
    paid: 0,
  });
  expect(() => fromAutosave(save, data)).toThrow(/unknown tower/);
});
