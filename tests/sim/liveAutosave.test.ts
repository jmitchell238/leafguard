import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { liveAutosave, playSignature, fromAutosave } from '../../src/sim/snapshot';
import { World } from '../../src/sim/world';

const data = loadGameData();
const fresh = (): World => new World(data, 'meadow', 'easy', { seeds: 3000 });

test('every kind of player action changes the play signature; idle time and pops do not', () => {
  const world = fresh();
  const seen = new Set<string>([playSignature(world)]);
  const expectNew = (): void => {
    const next = playSignature(world);
    expect(seen.has(next)).toBe(false);
    seen.add(next);
  };
  expect(world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 }).ok).toBe(true);
  expectNew(); // placed
  const uid = world.towers[0]!.uid;
  expect(world.dispatch({ type: 'upgradeTower', towerUid: uid, path: 0 }).ok).toBe(true);
  expectNew(); // upgraded
  expect(world.dispatch({ type: 'setTargetMode', towerUid: uid, mode: 'strong' }).ok).toBe(true);
  expectNew(); // re-aimed
  expect(world.dispatch({ type: 'moveFriend', towerUid: uid, x: 560, y: 360 }).ok).toBe(true);
  expectNew(); // moved
  const before = playSignature(world);
  world.tick(1 / 60);
  expect(playSignature(world)).toBe(before); // time passing is not an action
  world.backpack = { ...world.backpack, snail_shell: (world.backpack.snail_shell ?? 0) - 1 };
  expectNew(); // a power-up used
  expect(world.dispatch({ type: 'sellTower', towerUid: uid }).ok).toBe(true);
  expectNew(); // sold
  world.dispatch({ type: 'startRound' });
  expectNew(); // round started
});

test('between rounds the live save is the board exactly as it stands', () => {
  const world = fresh();
  world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  const live = liveAutosave(world);
  expect(live.seeds).toBe(world.seeds);
  expect(live.towers).toHaveLength(1);
  const resumed = fromAutosave(live, data);
  expect(resumed.seeds).toBe(world.seeds);
  expect(resumed.towers).toHaveLength(1);
});

test('in a round the live save keeps the round-start seeds and hearts, minus what was bought since', () => {
  const world = fresh();
  world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  world.dispatch({ type: 'startRound' });
  const start = world.autosave;
  expect(world.phase).toBe('running');
  for (let n = 0; n < 600; n++) world.tick(1 / 60); // pops, leaks and seeds change; the round start does not
  const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 700, y: 360 });
  expect(placed.ok).toBe(true);
  const cost = world.towers[1]!.paid;
  const live = liveAutosave(world);
  expect(live.round).toBe(start.round);
  expect(live.hearts).toBe(start.hearts);
  expect(live.seeds).toBe(start.seeds - cost);
  expect(live.towers).toHaveLength(2);
  // Resuming gives an idle board at that round with both friends.
  const resumed = fromAutosave(live, data);
  expect(resumed.phase).toBe('idle');
  expect(resumed.round).toBe(start.round);
  expect(resumed.towers).toHaveLength(2);
});
