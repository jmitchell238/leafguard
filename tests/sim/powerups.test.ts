import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { STEP } from '../../src/sim/loop';
import { powerupRefusal, previewTargets } from '../../src/sim/systems/powerups';
import { spawnOne } from '../../src/sim/systems/spawn';
import { World } from '../../src/sim/world';

const data = loadGameData();
const slow = data.powerups.items.find((item) => item.effect === 'slow');
const seedRain = data.powerups.items.find((item) => item.effect === 'seeds');
const heartBerry = data.powerups.items.find((item) => item.effect === 'hearts');
if (!slow || slow.effect !== 'slow' || !seedRain || seedRain.effect !== 'seeds' || !heartBerry || heartBerry.effect !== 'hearts') {
  throw new Error('powerups missing');
}

/** A round with no groups, so the test controls every gloop. */
function running(difficulty = 'easy', mapId = 'meadow'): World {
  const world = new World({ ...data, rounds: data.rounds.map((round) => ({ ...round, groups: [] })) }, mapId, difficulty);
  world.dispatch({ type: 'startRound' });
  return world;
}

function walkOf(world: World, index: number, seconds: number): number {
  const before = world.enemies.distance[index]!;
  for (let n = 0; n < Math.round(seconds / STEP); n++) world.tick(STEP);
  return world.enemies.distance[index]! - before;
}

test('Snail Shell halves every gloop speed for its seconds, then ends', () => {
  const plain = running();
  const a = spawnOne(plain, 'berry', {}, 0, -1, 0);
  const normalWalk = walkOf(plain, a, 4);

  const world = running();
  const b = spawnOne(world, 'berry', {}, 0, -1, 0);
  expect(world.dispatch({ type: 'usePowerup', powerupId: slow.id })).toEqual({ ok: true });
  expect(world.backpack[slow.id]).toBe(data.powerups.startCount - 1);
  const slowWalk = walkOf(world, b, 4);
  expect(slowWalk).toBeCloseTo(normalWalk * slow.factor, 1);

  // Past its seconds the speed is back to normal.
  walkOf(world, b, slow.seconds);
  const after = walkOf(world, b, 2);
  const plainAfter = walkOf(plain, a, 2);
  expect(after).toBeCloseTo(plainAfter, 1);
});

test('Snail Shell also slows blimps and bosses, and a retry clears it', () => {
  const world = running();
  const blimp = spawnOne(world, 'jelly_blimp', {}, 0, -1, 0);
  world.dispatch({ type: 'usePowerup', powerupId: slow.id });
  expect(world.time).toBeLessThan(world.snailUntil);
  const walked = walkOf(world, blimp, 2);
  const def = world.enemiesById.get('jelly_blimp')!;
  expect(walked).toBeCloseTo(def.speed * world.speedMult * slow.factor * 2, 0);
  world.tryRoundAgain();
  expect(world.snailUntil).toBeLessThan(0);
});

test('Snail Shell is refused between rounds and keeps the power-up', () => {
  const world = new World(data, 'meadow', 'easy');
  expect(world.dispatch({ type: 'usePowerup', powerupId: slow.id })).toEqual({ ok: false, reason: 'not_running' });
  expect(world.backpack[slow.id]).toBe(data.powerups.startCount);
});

test('Golden Acorn fully upgrades a friend for free and does not raise what selling refunds', () => {
  const world = new World(data, 'meadow', 'normal');
  const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  if (!placed.ok || placed.towerUid === undefined) throw new Error('could not place');
  const tower = world.towers[0]!;
  const paid = tower.paid;
  const seeds = world.seeds;
  const before = { ...tower.attack };
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'golden_acorn', towerUid: placed.towerUid })).toEqual({ ok: true });
  expect(tower.tiers).toEqual([3, 3, 3]);
  expect(tower.paid).toBe(paid);
  expect(world.seeds).toBe(seeds);
  expect(tower.attack).not.toEqual(before);
  expect(world.backpack.golden_acorn).toBe(data.powerups.startCount - 1);
  world.backpack.golden_acorn = 3;
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'golden_acorn', towerUid: placed.towerUid })).toEqual({ ok: false, reason: 'not_needed' });
  expect(world.backpack.golden_acorn).toBe(3);
  const refund = world.seeds;
  world.dispatch({ type: 'sellTower', towerUid: placed.towerUid });
  expect(world.seeds - refund).toBe(Math.floor(paid * world.sellRate));
});

test('Golden Acorn needs a real friend', () => {
  const world = new World(data, 'meadow', 'easy');
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'golden_acorn', towerUid: 99 })).toEqual({ ok: false, reason: 'unknown_tower' });
  expect(world.backpack.golden_acorn).toBe(data.powerups.startCount);
});

test('Seed Rain adds the seeds from data', () => {
  const world = new World(data, 'meadow', 'easy');
  const before = world.seeds;
  expect(world.dispatch({ type: 'usePowerup', powerupId: seedRain.id }).ok).toBe(true);
  expect(world.seeds).toBe(before + seedRain.amount);
});

test('Heart Berry adds hearts, never past the full hearts, and is kept when hearts are full', () => {
  const world = new World(data, 'meadow', 'easy', { hearts: 100 });
  expect(world.dispatch({ type: 'usePowerup', powerupId: heartBerry.id }).ok).toBe(true);
  expect(world.hearts).toBe(100 + heartBerry.amount);
  const nearly = new World(data, 'meadow', 'easy', { hearts: world.startHearts - 2, backpack: { heart_berry: 3 } });
  nearly.dispatch({ type: 'usePowerup', powerupId: heartBerry.id });
  expect(nearly.hearts).toBe(nearly.startHearts);
  expect(nearly.dispatch({ type: 'usePowerup', powerupId: heartBerry.id })).toEqual({ ok: false, reason: 'not_needed' });
  expect(nearly.backpack[heartBerry.id]).toBe(2);
});

test('Leaf Storm pops every gloop but bosses, paying their normal seeds', () => {
  const world = running();
  const lemon = spawnOne(world, 'lemon', {}, 100, -1, 0);
  spawnOne(world, 'jelly_blimp', {}, 200, -1, 0);
  const boss = spawnOne(world, 'big_berry', {}, 300, -1, 0);
  const bossUid = world.enemies.uid[boss]!;
  expect(lemon).toBeGreaterThanOrEqual(0);
  const byId = world.enemiesById;
  const cash = (id: string): number => {
    const def = byId.get(id)!;
    return def.cash + def.children.reduce((sum, child) => sum + child.count * cash(child.id), 0);
  };
  const before = world.seeds;
  world.events.length = 0;
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'leaf_storm' })).toEqual({ ok: true });
  expect(world.enemies.count).toBe(1);
  expect(world.enemies.uid[world.enemies.aliveIndices[0]!]).toBe(bossUid);
  expect(world.seeds - before).toBe(cash('lemon') + cash('jelly_blimp'));
  expect(world.events.filter((event) => event.type === 'enemyPopped')).toHaveLength(2);
  expect(world.events.some((event) => event.type === 'powerupUsed')).toBe(true);
});

test('Leaf Storm with nothing to pop, or between rounds, is refused and kept', () => {
  const world = running();
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'leaf_storm' })).toEqual({ ok: false, reason: 'not_needed' });
  spawnOne(world, 'big_berry', {}, 0, -1, 0);
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'leaf_storm' })).toEqual({ ok: false, reason: 'not_needed' });
  const idle = new World(data, 'meadow', 'easy');
  expect(idle.dispatch({ type: 'usePowerup', powerupId: 'leaf_storm' })).toEqual({ ok: false, reason: 'not_running' });
  expect(world.backpack.leaf_storm).toBe(data.powerups.startCount);
});

test('power-ups work in a boss round', () => {
  const map = data.maps[0]!;
  const world = new World(data, map.id, 'easy', { backpack: { seed_rain: 2 } });
  world.round = world.lastRound;
  world.dispatch({ type: 'startRound' });
  world.tick(STEP);
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'seed_rain' }).ok).toBe(true);
});

test('an empty slot, an unknown id and a finished game are refused', () => {
  const world = new World(data, 'meadow', 'easy', { backpack: { seed_rain: 0 } });
  expect(world.backpack.seed_rain).toBe(0);
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'seed_rain' })).toEqual({ ok: false, reason: 'none_left' });
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'nope' })).toEqual({ ok: false, reason: 'unknown_powerup' });
  world.phase = 'defeat';
  expect(world.dispatch({ type: 'usePowerup', powerupId: 'seed_rain' })).toEqual({ ok: false, reason: 'game_over' });
});

test('the backpack is clamped to the cap and missing ids start at startCount', () => {
  const world = new World(data, 'meadow', 'easy', { backpack: { seed_rain: 99, heart_berry: -3 } });
  expect(world.backpack.seed_rain).toBe(data.powerups.cap);
  expect(world.backpack.heart_berry).toBe(0);
  expect(world.backpack.leaf_storm).toBe(data.powerups.startCount);
});

test('using power-ups does not change the stars rule', async () => {
  const { starsForWin } = await import('../../src/sim/stars');
  expect(starsForWin(150, 150)).toBe(3);
});

test('previewTargets: Leaf Storm lists every gloop it will pop and skips bosses', () => {
  const world = running();
  const a = spawnOne(world, 'lemon', {}, 100, -1, 0);
  const b = spawnOne(world, 'jelly_blimp', {}, 200, -1, 0);
  const boss = spawnOne(world, 'big_berry', {}, 300, -1, 0);
  const targets = previewTargets(world, 'leaf_storm');
  expect(targets.sort()).toEqual([world.enemies.uid[a]!, world.enemies.uid[b]!].sort());
  expect(targets).not.toContain(world.enemies.uid[boss]!);
  // The preview matches what the storm really pops.
  world.events.length = 0;
  world.dispatch({ type: 'usePowerup', powerupId: 'leaf_storm' });
  const popped = world.events.flatMap((event) => (event.type === 'enemyPopped' ? [event.uid] : []));
  expect(popped.sort()).toEqual(targets);
});

test('previewTargets: Snail Shell lists every gloop, bosses too', () => {
  const world = running();
  const a = spawnOne(world, 'lemon', {}, 100, -1, 0);
  const boss = spawnOne(world, 'big_berry', {}, 300, -1, 0);
  expect(previewTargets(world, slow.id).sort()).toEqual([world.enemies.uid[a]!, world.enemies.uid[boss]!].sort());
});

test('previewTargets: Golden Acorn lists friends with upgrades left; counters have no targets', () => {
  const world = new World(data, 'meadow', 'normal');
  const one = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  const two = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 700, y: 360 });
  if (!one.ok || !two.ok || one.towerUid === undefined || two.towerUid === undefined) throw new Error('could not place');
  expect(previewTargets(world, 'golden_acorn').sort()).toEqual([one.towerUid, two.towerUid].sort());
  world.dispatch({ type: 'usePowerup', powerupId: 'golden_acorn', towerUid: one.towerUid });
  expect(previewTargets(world, 'golden_acorn')).toEqual([two.towerUid]);
  expect(previewTargets(world, seedRain.id)).toEqual([]);
  expect(previewTargets(world, heartBerry.id)).toEqual([]);
  expect(previewTargets(world, 'nope')).toEqual([]);
});

test('powerupRefusal explains every refused case and agrees with usePowerup', () => {
  const idle = new World(data, 'meadow', 'easy');
  expect(powerupRefusal(idle, slow.id)).toBe('not_running');
  expect(powerupRefusal(idle, 'leaf_storm')).toBe('not_running');
  expect(powerupRefusal(idle, 'golden_acorn')).toBe('not_needed'); // no friends
  expect(powerupRefusal(idle, heartBerry.id)).toBe('not_needed'); // hearts full
  expect(powerupRefusal(idle, seedRain.id)).toBeNull();
  expect(powerupRefusal(idle, 'nope')).toBe('unknown_powerup');

  const world = running();
  expect(powerupRefusal(world, slow.id)).toBe('not_needed'); // no gloops
  expect(powerupRefusal(world, 'leaf_storm')).toBe('not_needed');
  expect(world.dispatch({ type: 'usePowerup', powerupId: slow.id })).toEqual({ ok: false, reason: 'not_needed' });
  expect(world.backpack[slow.id]).toBe(data.powerups.startCount);
  spawnOne(world, 'big_berry', {}, 0, -1, 0);
  expect(powerupRefusal(world, slow.id)).toBeNull();
  expect(powerupRefusal(world, 'leaf_storm')).toBe('not_needed'); // only a boss

  const hurt = new World(data, 'meadow', 'easy', { hearts: 5 });
  expect(powerupRefusal(hurt, heartBerry.id)).toBeNull();

  const empty = new World(data, 'meadow', 'easy', { backpack: { seed_rain: 0 } });
  expect(powerupRefusal(empty, seedRain.id)).toBe('none_left');
  empty.phase = 'defeat';
  expect(powerupRefusal(empty, seedRain.id)).toBe('game_over');
});
