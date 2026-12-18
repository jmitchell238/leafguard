import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { applyUpgrades } from '../../src/sim/stats';
import { canBuyUpgrade, maxedTiers } from '../../src/sim/upgrades';
import { World } from '../../src/sim/world';

const data = loadGameData();

function squirrelWorld(): World {
  const world = new World(data, 'meadow', 'easy', { seeds: 5000 });
  const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  if (!placed.ok || placed.towerUid === undefined) throw new Error('could not place squirrel');
  return world;
}

function buy(world: World, path: 0 | 1 | 2) {
  const uid = world.towers[0]?.uid;
  if (uid === undefined) throw new Error('no friend');
  return world.dispatch({ type: 'upgradeTower', towerUid: uid, path });
}

test('acorn upgrades add pierce and damage from the base', () => {
  const world = squirrelWorld();
  const attack = () => world.towers[0]?.attack;
  expect(attack()?.pierce).toBe(2);
  expect(buy(world, 0).ok).toBe(true);
  expect(attack()?.pierce).toBe(4);
  expect(buy(world, 0).ok).toBe(true);
  expect(attack()?.pierce).toBe(7);
  expect(buy(world, 0).ok).toBe(true);
  expect(attack()?.damage).toBe(2);
  expect(attack()?.pierce).toBe(9);
  expect(world.towers[0]?.tiers).toEqual([3, 0, 0]);
});

test('keen eyes sees sneaky gloops and reaches 240', () => {
  const world = squirrelWorld();
  expect(buy(world, 2).ok).toBe(true);
  expect(buy(world, 2).ok).toBe(true);
  expect(world.towers[0]?.attack.seesSneaky).toBe(true);
  expect(world.towers[0]?.attack.range).toBe(240);
});

test('every path can reach tier 3, in any order', () => {
  const world = squirrelWorld();
  for (const path of [2, 0, 1, 2, 1, 0, 1, 0, 2] as const) expect(buy(world, path).ok).toBe(true);
  expect(world.towers[0]?.tiers).toEqual([3, 3, 3]);
});

test('a fourth tier, a skipped tier and a maxed path are refused', () => {
  const world = squirrelWorld();
  for (let n = 0; n < 3; n++) expect(buy(world, 0).ok).toBe(true);
  expect(buy(world, 0)).toEqual({ ok: false, reason: 'path_maxed' });
  expect(canBuyUpgrade({ tiers: [3, 0, 0] }, 0, 4)).toBe(false);
  expect(canBuyUpgrade({ tiers: [0, 0, 0] }, 0, 2)).toBe(false);
  expect(canBuyUpgrade({ tiers: [3, 3, 0] }, 2, 1)).toBe(true);
  expect(canBuyUpgrade({ tiers: [3, 3, 2] }, 2, 3)).toBe(true);
  expect(world.towers[0]?.tiers).toEqual([3, 0, 0]);
});

test('maxedTiers is 3-3-3 for every friend', () => {
  for (const def of data.towers) expect(maxedTiers(def)).toEqual([3, 3, 3]);
});

test('recomputing from the base matches applying upgrades one at a time', () => {
  const squirrel = data.towers.find((tower) => tower.id === 'acorn_squirrel');
  if (!squirrel) throw new Error('missing acorn_squirrel');
  const owned = squirrel.upgrades.filter((upgrade) => upgrade.path === 0);
  const recomputed = applyUpgrades(squirrel.baseAttack, owned);
  let sequential = applyUpgrades(squirrel.baseAttack, []);
  for (const upgrade of owned) sequential = applyUpgrades(sequential, [upgrade]);
  expect(recomputed).toEqual(sequential);
  expect(recomputed.pierce).toBe(9);
  expect(recomputed.damage).toBe(2);
});

test('selling a friend that paid 290 refunds 217 (75 percent, rounded down)', () => {
  const world = new World(data, 'meadow', 'normal');
  const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  if (!placed.ok || placed.towerUid === undefined) throw new Error('could not place squirrel');
  expect(world.dispatch({ type: 'upgradeTower', towerUid: placed.towerUid, path: 2 }).ok).toBe(true);
  expect(world.towers[0]?.paid).toBe(290);
  const sold = world.dispatch({ type: 'sellTower', towerUid: placed.towerUid });
  expect(sold).toEqual({ ok: true });
  expect(world.seeds).toBe(650 - 290 + 217);
  expect(world.towers).toHaveLength(0);
  expect(world.events.some((event) => event.type === 'towerSold' && event.refund === 217)).toBe(true);
});

test('targeting cycles on the friend', () => {
  const world = squirrelWorld();
  const uid = world.towers[0]?.uid;
  if (uid === undefined) throw new Error('no friend');
  expect(world.towers[0]?.targetMode).toBe('first');
  expect(world.dispatch({ type: 'setTargetMode', towerUid: uid, mode: 'last' }).ok).toBe(true);
  expect(world.towers[0]?.targetMode).toBe('last');
  expect(world.dispatch({ type: 'setTargetMode', towerUid: uid, mode: 'close' }).ok).toBe(true);
  expect(world.dispatch({ type: 'setTargetMode', towerUid: uid, mode: 'strong' }).ok).toBe(true);
  expect(world.dispatch({ type: 'setTargetMode', towerUid: uid, mode: 'first' }).ok).toBe(true);
  expect(world.towers[0]?.targetMode).toBe('first');
});
