import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { STEP } from '../../src/sim/loop';
import { priceOf, upgradePriceOf } from '../../src/sim/systems/economy';
import { sellRefund } from '../../src/sim/stats';
import { World } from '../../src/sim/world';

const data = loadGameData();
const emptyRounds = data.rounds.map((round) => ({ round: round.round, groups: [] }));

/** Empty rounds, so each one starts and ends at once; the real round order still applies. */
function playThrough(mapId: string, difficulty: string): { started: number[]; ended: number[]; world: World; victories: number } {
  const world = new World({ ...data, rounds: emptyRounds }, mapId, difficulty);
  const started: number[] = [];
  const ended: number[] = [];
  let victories = 0;
  for (let guard = 0; guard < 200 && world.phase !== 'victory'; guard++) {
    expect(world.dispatch({ type: 'startRound' }).ok).toBe(true);
    for (let n = 0; n < 5 && world.phase === 'running'; n++) world.tick(STEP);
    for (const event of world.events.splice(0)) {
      if (event.type === 'roundStarted') started.push(event.round);
      if (event.type === 'roundEnded') ended.push(event.round);
      if (event.type === 'victory') victories++;
    }
  }
  return { started, ended, world, victories };
}

test('every map plays each of its rounds exactly once, in order, and then wins', () => {
  for (const map of data.maps) {
    for (const difficulty of ['easy', 'normal']) {
      const { started, ended, world, victories } = playThrough(map.id, difficulty);
      const expected = Array.from({ length: map.level.lastRound - map.level.firstRound + 1 }, (_, i) => map.level.firstRound + i);
      expect(started, `${map.id} ${difficulty} started`).toEqual(expected);
      expect(ended, `${map.id} ${difficulty} ended`).toEqual(expected);
      expect(victories).toBe(1);
      expect(world.phase).toBe('victory');
      // the counter stops on the last round; there is no extra "round 11" and no repeat of the last one
      expect(world.round).toBe(map.level.lastRound);
    }
  }
});

test('nothing more can start after a win, and no second victory is announced', () => {
  const { world } = playThrough('meadow', 'easy');
  expect(world.dispatch({ type: 'startRound' }).ok).toBe(false);
  for (let n = 0; n < 20; n++) world.tick(STEP);
  expect(world.events.filter((event) => event.type === 'victory')).toHaveLength(0);
  expect(world.round).toBe(data.maps.find((m) => m.id === 'meadow')!.level.lastRound);
});

test('a map starts on its own first round with its own seeds for each difficulty', () => {
  for (const map of data.maps) {
    for (const difficulty of data.difficulties) {
      const world = new World(data, map.id, difficulty.id);
      expect(world.round).toBe(map.level.firstRound);
      expect(world.lastRound).toBe(map.level.lastRound);
      const start = map.level.startSeeds;
      expect(world.seeds).toBe(typeof start === 'number' ? start : start[difficulty.id]);
      expect(world.hearts).toBe(difficulty.lives);
      expect(world.phase).toBe('idle');
    }
  }
});

function place(world: World, towerId: string): number {
  for (let y = 100; y < 1150; y += 40) {
    for (let x = 100; x < 1300; x += 40) {
      const result = world.dispatch({ type: 'placeTower', towerId, x, y });
      if (result.ok && result.towerUid !== undefined) return result.towerUid;
    }
  }
  throw new Error(`no room for ${towerId}`);
}

test('every friend: price, every upgrade price and the sell refund follow the difficulty', () => {
  for (const difficulty of data.difficulties) {
    for (const def of data.towers) {
      const world = new World(data, 'meadow', difficulty.id);
      world.seeds = 1_000_000;
      const uid = place(world, def.id);
      let paid = priceOf(def.cost, difficulty);
      expect(1_000_000 - world.seeds).toBe(paid);
      for (const path of [0, 1, 2] as const) {
        for (let tier = 1; tier <= 3; tier++) {
          const upgrade = def.upgrades.find((u) => u.path === path && u.tier === tier)!;
          const before = world.seeds;
          expect(world.dispatch({ type: 'upgradeTower', towerUid: uid, path })).toEqual({ ok: true });
          const price = upgradePriceOf(upgrade.cost, difficulty);
          expect(before - world.seeds, `${def.id} ${path}.${tier} ${difficulty.id}`).toBe(price);
          paid += price;
        }
        expect(world.dispatch({ type: 'upgradeTower', towerUid: uid, path })).toEqual({ ok: false, reason: 'path_maxed' });
      }
      expect(world.towers[0]!.paid).toBe(paid);
      const before = world.seeds;
      expect(world.dispatch({ type: 'sellTower', towerUid: uid })).toEqual({ ok: true });
      expect(world.seeds - before).toBe(sellRefund(paid, difficulty.sellRate));
      expect(world.towers).toHaveLength(0);
    }
  }
});

test('Easy gives everything back on a sale and Normal gives back three quarters, rounded down', () => {
  expect(sellRefund(101, 1)).toBe(101);
  expect(sellRefund(101, 0.75)).toBe(75);
  expect(sellRefund(0, 0.75)).toBe(0);
  expect(sellRefund(4, 0.75)).toBe(3);
});

test('upgrade and sell refusals: unknown friend, too poor, selling twice', () => {
  const world = new World(data, 'meadow', 'normal');
  const uid = place(world, data.towers[0]!.id);
  world.seeds = 0;
  expect(world.dispatch({ type: 'upgradeTower', towerUid: uid, path: 0 })).toEqual({ ok: false, reason: 'not_enough_seeds' });
  expect(world.dispatch({ type: 'upgradeTower', towerUid: 9999, path: 0 })).toEqual({ ok: false, reason: 'unknown_tower' });
  expect(world.dispatch({ type: 'sellTower', towerUid: uid }).ok).toBe(true);
  expect(world.dispatch({ type: 'sellTower', towerUid: uid })).toEqual({ ok: false, reason: 'unknown_tower' });
  expect(world.dispatch({ type: 'placeTower', towerId: 'no_such_friend', x: 500, y: 360 }).ok).toBe(false);
});
