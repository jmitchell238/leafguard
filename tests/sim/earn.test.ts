import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { awardWin } from '../../src/save/earn';
import { defaultPowerups } from '../../src/save/powerups';
import { applyHit } from '../../src/sim/damage';
import { mulberry32 } from '../../src/sim/rng';
import { spawnOne } from '../../src/sim/systems/spawn';
import { World } from '../../src/sim/world';
import type { Hit } from '../../src/sim/types';

const data = loadGameData();
const total = (bag: Record<string, number>): number => Object.values(bag).reduce((sum, n) => sum + n, 0);
const BIG: Hit = { damage: 1e9, damageType: 'poke', slowFactor: 1, slowDuration: 0, slowsBlimps: false, blimpBonus: 0, seesSneaky: true };

/** A world with no rounds' gloops, where one boss is popped. Returns the world and the earned events. */
function popBoss(seed: number, backpack?: Record<string, number>): World {
  const world = new World({ ...data, rounds: data.rounds.map((round) => ({ ...round, groups: [] })) }, 'meadow', 'easy', { seed, backpack });
  world.dispatch({ type: 'startRound' });
  const index = spawnOne(world, 'big_berry', {}, 0, -1, 0);
  world.events.length = 0;
  applyHit(world, index, BIG);
  return world;
}

test('popping a boss adds exactly one power-up and says so', () => {
  const world = popBoss(7);
  const before = total(defaultPowerups());
  expect(total(world.backpack)).toBe(before + 1);
  const earned = world.events.filter((event) => event.type === 'powerupEarned');
  expect(earned).toHaveLength(1);
  const event = earned[0]!;
  if (event.type !== 'powerupEarned') throw new Error('type');
  expect(world.backpack[event.powerupId]).toBe(data.powerups.startCount + 1);
});

test('a boss drop is the same for the same seed', () => {
  const pick = (seed: number): string[] => popBoss(seed).events.flatMap((event) => (event.type === 'powerupEarned' ? [event.powerupId] : []));
  expect(pick(11)).toEqual(pick(11));
  const seen = new Set<string>();
  for (let seed = 1; seed < 40; seed++) pick(seed).forEach((id) => seen.add(id));
  expect(seen.size).toBeGreaterThan(1);
});

test('there is no limit: a big backpack still gains one', () => {
  const big = Object.fromEntries(data.powerups.items.map((item) => [item.id, 250]));
  const world = popBoss(3, big);
  expect(total(world.backpack)).toBe(250 * data.powerups.items.length + 1);
});

test('awardWin: a win gives mapWin items; a new best gives newBest more', () => {
  const { mapWin, newBest } = data.powerups.earn;
  const win = awardWin(defaultPowerups(), { newBest: false }, mulberry32(5));
  expect(win.won).toHaveLength(mapWin);
  expect(total(win.backpack)).toBe(total(defaultPowerups()) + mapWin);
  const best = awardWin(defaultPowerups(), { newBest: true }, mulberry32(5));
  expect(best.won).toHaveLength(mapWin + newBest);
  expect(total(best.backpack)).toBe(total(defaultPowerups()) + mapWin + newBest);
  expect(awardWin(defaultPowerups(), { newBest: true }, mulberry32(5)).won).toEqual(best.won);
});

test('awardWin keeps big counts and does not change the backpack it was given', () => {
  const big = Object.fromEntries(data.powerups.items.map((item) => [item.id, 999]));
  const result = awardWin(big, { newBest: true }, mulberry32(1));
  expect(total(result.backpack)).toBe(999 * data.powerups.items.length + result.won.length);
  expect(result.won.length).toBeGreaterThan(0);
  expect(total(big)).toBe(999 * data.powerups.items.length);
});
