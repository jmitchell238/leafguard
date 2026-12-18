import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import {
  DEBUG_KEY,
  anyDebug,
  changesRun,
  defaultDebug,
  loadDebug,
  openMaps,
  saveDebug,
  simDebugOf,
  type TextStorage,
} from '../../src/save/debug';
import { nextTap } from '../../src/save/debugTaps';
import { STEP, FixedStepper } from '../../src/sim/loop';
import { maxedTiers, canBuyUpgrade } from '../../src/sim/upgrades';
import { DEBUG_SEEDS, World } from '../../src/sim/world';

const data = loadGameData();

function memory(): TextStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

test('debug settings default to all off and survive a round trip under their own key', () => {
  const store = memory();
  expect(loadDebug(store)).toEqual(defaultDebug());
  expect(anyDebug(defaultDebug())).toBe(false);
  const on = { ...defaultDebug(), infiniteSeeds: true, bossesOnly: true };
  saveDebug(store, on);
  expect([...store.map.keys()]).toEqual([DEBUG_KEY]);
  expect(loadDebug(store)).toEqual(on);
  saveDebug(store, defaultDebug());
  expect(store.map.size).toBe(0);
});

test('broken or odd stored values load as off', () => {
  const store = memory();
  store.setItem(DEBUG_KEY, '{nope');
  expect(loadDebug(store)).toEqual(defaultDebug());
  store.setItem(DEBUG_KEY, JSON.stringify({ cantLose: 'yes', friendsMaxed: true }));
  expect(loadDebug(store)).toEqual({ ...defaultDebug(), friendsMaxed: true });
  expect(loadDebug(null)).toEqual(defaultDebug());
});

test('unlock all maps opens every map without changing the earned set', () => {
  const ids = data.maps.map((map) => map.id);
  const earned = new Set(['meadow']);
  expect(openMaps(earned, ids, defaultDebug()).size).toBe(1);
  expect(openMaps(earned, ids, { ...defaultDebug(), unlockAllMaps: true }).size).toBe(ids.length);
  expect(earned.size).toBe(1);
});

test('which switches keep a run out of the real save', () => {
  expect(changesRun({ ...defaultDebug(), unlockAllMaps: true, extraSpeed: true })).toBe(false);
  expect(changesRun({ ...defaultDebug(), cantLose: true })).toBe(true);
  expect(simDebugOf({ ...defaultDebug(), bossesOnly: true }).bossesOnly).toBe(true);
});

test('five taps within the window count; a slow tap starts over', () => {
  let run = { count: 0, at: 0 };
  for (let n = 0; n < 5; n++) run = nextTap(run, 1000 + n * 1000);
  expect(run.count).toBe(5);
  run = nextTap({ count: 4, at: 0 }, 2000);
  expect(run.count).toBe(1);
});

test('infinite seeds keep the purse full while buying and ticking', () => {
  const world = new World(data, 'meadow', 'easy', { debug: { infiniteSeeds: true } });
  expect(world.seeds).toBe(DEBUG_SEEDS);
  expect(world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 }).ok).toBe(true);
  expect(world.seeds).toBe(DEBUG_SEEDS);
  world.dispatch({ type: 'startRound' });
  for (let n = 0; n < 600; n++) world.tick(STEP);
  expect(world.seeds).toBe(DEBUG_SEEDS);
});

test("can't lose: leaks cost nothing and the run is never lost", () => {
  const world = new World(data, 'meadow', 'easy', { debug: { cantLose: true } });
  const start = world.hearts;
  world.dispatch({ type: 'startRound' });
  for (let n = 0; n < 60 * 120 && world.phase === 'running'; n++) world.tick(STEP);
  expect(world.hearts).toBe(start);
  expect(world.phase).not.toBe('defeat');
  const normal = new World(data, 'meadow', 'easy');
  normal.dispatch({ type: 'startRound' });
  for (let n = 0; n < 60 * 120 && normal.phase === 'running'; n++) normal.tick(STEP);
  expect(normal.hearts).toBeLessThan(start);
});

test('friends maxed: every friend in the data is placed at legal top tiers', () => {
  for (const def of data.towers) {
    const tiers = maxedTiers(def);
    expect(tiers.filter((t) => t > 0).length).toBeLessThanOrEqual(2);
    expect(tiers.filter((t) => t === 3).length).toBe(1);
    expect(tiers.reduce((a, b) => a + b, 0)).toBe(5);
    const owned: [number, number, number] = [0, 0, 0];
    for (const path of [0, 1, 2] as const) {
      for (let tier = 1; tier <= tiers[path]; tier++) {
        expect(canBuyUpgrade({ tiers: owned }, path, tier)).toBe(true);
        owned[path] = tier;
      }
    }
  }
  const world = new World(data, 'meadow', 'easy', { debug: { friendsMaxed: true, infiniteSeeds: true } });
  const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  expect(placed.ok).toBe(true);
  const tower = world.towers[0]!;
  expect(tower.tiers.reduce((a, b) => a + b, 0)).toBe(5);
  const plain = new World(data, 'meadow', 'easy');
  plain.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  expect(tower.attack).not.toEqual(plain.towers[0]!.attack);
});

test('bosses only starts every map on its last round, and winning it ends the level', () => {
  for (const map of data.maps) {
    const world = new World(data, map.id, 'easy', { debug: { bossesOnly: true } });
    expect(world.round).toBe(map.level.lastRound);
    expect(world.round).toBe(map.level.order * 10);
    expect(world.dispatch({ type: 'startRound' }).ok).toBe(true);
    expect(world.bossQueue.length).toBeGreaterThan(0);
  }
  const world = new World(data, 'meadow', 'easy', { debug: { bossesOnly: true, cantLose: true } });
  world.dispatch({ type: 'startRound' });
  for (let n = 0; n < 60 * 300 && world.phase === 'running'; n++) world.tick(STEP);
  expect(world.phase).toBe('victory');
});

test('extra speed multiplies the stepper', () => {
  const plain = new FixedStepper();
  const boosted = new FixedStepper();
  boosted.boost = 3;
  expect(plain.advance(0.05)).toBe(3);
  expect(boosted.advance(0.05)).toBe(9);
});
