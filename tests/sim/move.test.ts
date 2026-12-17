import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { World } from '../../src/sim/world';

const data = loadGameData();

function setup(): { world: World; uid: number } {
  const world = new World(data, 'meadow', 'easy', { seeds: 5000 });
  const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  if (!placed.ok || placed.towerUid === undefined) throw new Error('placement failed');
  return { world, uid: placed.towerUid };
}

test('a friend moves to a legal spot for free', () => {
  const { world, uid } = setup();
  const seeds = world.seeds;
  expect(world.dispatch({ type: 'moveFriend', towerUid: uid, x: 850, y: 440 })).toEqual({ ok: true, towerUid: uid });
  expect(world.towers[0]).toMatchObject({ x: 850, y: 440 });
  expect(world.seeds).toBe(seeds);
  expect(world.events.some((event) => event.type === 'towerMoved' && event.towerUid === uid)).toBe(true);
});

test('an illegal move is rejected and the friend does not change', () => {
  const { world, uid } = setup();
  const before = JSON.stringify(world.towers[0]);
  expect(world.dispatch({ type: 'moveFriend', towerUid: uid, x: 500, y: 285 })).toEqual({ ok: false, reason: 'bad_spot' });
  expect(world.dispatch({ type: 'moveFriend', towerUid: uid, x: 1350, y: 400 })).toEqual({ ok: false, reason: 'bad_spot' });
  expect(world.dispatch({ type: 'moveFriend', towerUid: 999, x: 850, y: 440 })).toEqual({ ok: false, reason: 'unknown_tower' });
  expect(JSON.stringify(world.towers[0])).toBe(before);
  expect(world.events.some((event) => event.type === 'towerMoved')).toBe(false);
});

test('a spot next to its own old spot is allowed, but not on another friend', () => {
  const { world, uid } = setup();
  // 20 units over would overlap the friend's own old spot; it must not block itself.
  expect(world.dispatch({ type: 'moveFriend', towerUid: uid, x: 520, y: 360 }).ok).toBe(true);
  const other = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 850, y: 440 });
  expect(other.ok).toBe(true);
  expect(world.dispatch({ type: 'moveFriend', towerUid: uid, x: 860, y: 440 })).toEqual({ ok: false, reason: 'bad_spot' });
});

test('a moved friend keeps its upgrades, targeting and cooldown, and the save has the new spot', () => {
  const { world, uid } = setup();
  expect(world.dispatch({ type: 'upgradeTower', towerUid: uid, path: 0 }).ok).toBe(true);
  world.dispatch({ type: 'setTargetMode', towerUid: uid, mode: 'strong' });
  const tower = world.towers[0]!;
  tower.cooldown = 0.4;
  const { tiers, paid, attack } = { tiers: [...tower.tiers], paid: tower.paid, attack: { ...tower.attack } };
  expect(world.dispatch({ type: 'moveFriend', towerUid: uid, x: 850, y: 440 }).ok).toBe(true);
  expect(tower.uid).toBe(uid);
  expect(tower.tiers).toEqual(tiers);
  expect(tower.paid).toBe(paid);
  expect(tower.attack).toEqual(attack);
  expect(tower.targetMode).toBe('strong');
  expect(tower.cooldown).toBe(0.4);
  world.dispatch({ type: 'startRound' });
  expect(world.autosave.towers[0]).toMatchObject({ x: 850, y: 440, tiers });
});

test('a friend can be moved in the middle of a round', () => {
  const { world, uid } = setup();
  world.dispatch({ type: 'startRound' });
  expect(world.phase).toBe('running');
  expect(world.dispatch({ type: 'moveFriend', towerUid: uid, x: 850, y: 440 }).ok).toBe(true);
});
