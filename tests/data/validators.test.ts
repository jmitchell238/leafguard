import { expect, test } from 'vitest';
import difficultiesJson from '../../data/difficulties.json';
import enemiesJson from '../../data/enemies.json';
import roundsJson from '../../data/rounds.json';
import towersJson from '../../data/towers.json';
import meadowJson from '../../data/maps/meadow.json';
import { validateDailyGift } from '../../src/data/dailyGift';
import { validatePowerups, powerupsData } from '../../src/data/powerups';
import { placementData } from '../../src/data/placement';
import { validateGameFiles } from '../../src/data/validators';
import { loadGameData } from '../../src/data/load';
import { dailyGiftData } from '../../src/data/dailyGift';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const clone = <T>(value: T): T => structuredClone(value);

function files(change: (f: { towers: Json[]; enemies: Json[]; rounds: Json[]; difficulties: Json[]; map: Json }) => void) {
  const f = { towers: clone(towersJson) as Json[], enemies: clone(enemiesJson) as Json[], rounds: clone(roundsJson) as Json[], difficulties: clone(difficultiesJson) as Json[], map: clone(meadowJson) as Json };
  change(f);
  return () =>
    validateGameFiles({ towers: f.towers, enemies: f.enemies, rounds: f.rounds, difficulties: f.difficulties, maps: [{ file: 'data/maps/meadow.json', data: f.map }] });
}

const enemy = (f: { enemies: Json[] }, id: string): Json => f.enemies.find((e) => e.id === id)!;

test('the real data passes', () => {
  expect(files(() => undefined)).not.toThrow();
});

test('towers: duplicate ids, duplicate upgrades, bad stats and missing tiers are named', () => {
  expect(files((f) => f.towers.push(clone(f.towers[0]!)))).toThrow(/data\/towers\.json: acorn_squirrel: duplicate id/);
  expect(files((f) => ((f.towers[0]!.upgrades[1].path = f.towers[0]!.upgrades[0].path), (f.towers[0]!.upgrades[1].tier = f.towers[0]!.upgrades[0].tier)))).toThrow(/duplicate upgrade/);
  expect(files((f) => (f.towers[0]!.upgrades[0].effects[0].stat = 'nonsense'))).toThrow();
  expect(files((f) => f.towers[0]!.upgrades.push(clone(f.towers[0]!.upgrades[0])))).toThrow(/expected 9 upgrades/);
});

test('enemies: duplicate id, unknown regrow, boss rules, wrong totals and cycles', () => {
  expect(files((f) => f.enemies.push(clone(f.enemies[0]!)))).toThrow(/duplicate id/);
  expect(files((f) => (enemy(f, 'berry').regrowInto = 'nothing'))).toThrow(/unknown regrowInto nothing/);
  expect(files((f) => (enemy(f, 'big_berry').children = [{ id: 'berry', count: 1 }]))).toThrow(/a boss has no children/);
  expect(files((f) => (enemy(f, 'big_berry').regrowInto = 'berry'))).toThrow(/a boss does not regrow/);
  expect(files((f) => (enemy(f, 'big_berry').allowedMods = ['sneaky']))).toThrow(/only the helmet mod/);
  expect(files((f) => (enemy(f, 'big_berry').boss.gloop = 'nothing'))).toThrow(/unknown boss gloop nothing/);
  expect(files((f) => (enemy(f, 'king_jelly').boss.summon = 'nothing'))).toThrow(/unknown boss gloop nothing/);
  expect(files((f) => ((enemy(f, 'big_berry').boss.minCount = 9), (enemy(f, 'big_berry').boss.maxCount = 2)))).toThrow(/minCount is above maxCount/);
  expect(files((f) => (enemy(f, 'king_jelly').allowedMods = []))).toThrow(/phases boss needs the helmet mod/);
  // a cycle: the first gloop pops into the second which pops into the first (rbe kept equal so only the cycle fails)
  expect(
    files((f) => {
      const a = enemy(f, 'berry');
      const b = enemy(f, 'blueberry');
      a.children = [{ id: 'blueberry', count: 1 }];
      b.children = [{ id: 'berry', count: 1 }];
      a.rbe = a.hp + b.rbe;
      b.rbe = b.hp + a.rbe;
    }),
  ).toThrow();
});

test('rounds: gaps, unknown or non-boss bosses, both boss fields, bad groups and mods', () => {
  expect(files((f) => f.rounds.splice(3, 1))).toThrow(/numbered 1\.\.N with no gaps/);
  expect(files((f) => (f.rounds[0]!.boss = 'berry'))).toThrow(/berry is not a boss/);
  expect(files((f) => ((f.rounds[0]!.boss = 'big_berry'), (f.rounds[0]!.bosses = [{ id: 'big_berry', delay: 1 }])))).toThrow(/boss or bosses, not both/);
  expect(files((f) => (f.rounds[0]!.bosses = [{ id: 'berry', delay: 1 }]))).toThrow(/berry is not a boss/);
  expect(files((f) => (f.rounds[0]!.groups[0].enemy = 'nothing'))).toThrow(/unknown enemy nothing/);
  expect(files((f) => (f.rounds[0]!.groups[0].count = 0))).toThrow(/count must be >= 1/);
  expect(files((f) => ((f.rounds[0]!.groups[0].start = 9), (f.rounds[0]!.groups[0].end = 1)))).toThrow(/start is after end/);
});

test('maps: first after last, duplicate order, short or broken paths, an entrance inside the board, split ends', () => {
  expect(files((f) => ((f.map.level.firstRound = 5), (f.map.level.lastRound = 2)))).toThrow(/is after lastRound/);
  expect(files((f) => (f.map.paths[0].points = [[1, 2]]))).toThrow();
  expect(files((f) => (f.map.paths[0].points[0] = [700, 600]))).toThrow(/must start outside or on the board edge/);
  expect(
    files((f) => {
      const p = clone(f.map.paths[0]);
      p.id = 9;
      p.points[p.points.length - 1] = [p.points[p.points.length - 1][0] + 50, p.points[p.points.length - 1][1]];
      f.map.paths.push(p);
    }),
  ).toThrow(/must end at the same point/);
  expect(files((f) => (f.map.paths[0].points[1] = [Number.NaN, 4]))).toThrow();
});

test('difficulties may not run past the rounds', () => {
  expect(files((f) => (f.difficulties[0]!.lastRound = 101))).toThrow(/lastRound 101 is past 100 rounds/);
});

test('every map orders and covers its own ten rounds with no overlap', () => {
  const data = loadGameData();
  const ordered = [...data.maps].sort((a, b) => a.level.order - b.level.order);
  let next = 1;
  for (const map of ordered) {
    expect(map.level.firstRound).toBe(next);
    expect(map.level.lastRound - map.level.firstRound).toBe(9);
    next = map.level.lastRound + 1;
  }
});

test('power-up data: duplicate ids, bad numbers and a missing field are rejected by name', () => {
  const base = JSON.parse(JSON.stringify(powerupsData)) as Json;
  expect(() => validatePowerups(base)).not.toThrow();
  const dup = clone(base);
  dup.items.push(clone(dup.items[0]));
  expect(() => validatePowerups(dup)).toThrow(/data\/powerups\.json: snail_shell: duplicate id/);
  const badFactor = clone(base);
  badFactor.items[0].factor = 1.5;
  expect(() => validatePowerups(badFactor)).toThrow(/data\/powerups\.json/);
  const none = clone(base);
  none.items = [];
  expect(() => validatePowerups(none)).toThrow(/data\/powerups\.json/);
  const noEarn = clone(base);
  delete noEarn.earn;
  expect(() => validatePowerups(noEarn)).toThrow();
  expect(() => validatePowerups('nope')).toThrow();
});

test('daily gift data: seven days, known ids, counts of at least one', () => {
  const good = JSON.parse(JSON.stringify(dailyGiftData)) as Json;
  expect(() => validateDailyGift(good)).not.toThrow();
  const six = clone(good);
  six.days.pop();
  expect(() => validateDailyGift(six)).toThrow(/data\/dailyGift\.json/);
  const unknown = clone(good);
  unknown.days[2].rewards[0].id = 'mystery';
  expect(() => validateDailyGift(unknown)).toThrow(/mystery: not a power-up id/);
  const zero = clone(good);
  zero.days[0].rewards[0].count = 0;
  expect(() => validateDailyGift(zero)).toThrow();
  const empty = clone(good);
  empty.days[0].rewards = [];
  expect(() => validateDailyGift(empty)).toThrow();
  expect(() => validateDailyGift(good, ['only_this'])).toThrow(/not a power-up id/);
});

test('placement data has positive numbers and loads the maps in level order', () => {
  expect(placementData.snapRadius).toBeGreaterThan(0);
  expect(placementData.snapStep).toBeGreaterThan(0);
  expect(placementData.glowStep).toBeGreaterThan(0);
  const orders = loadGameData().maps.map((m) => m.level.order);
  expect(orders).toEqual([...orders].sort((a, b) => a - b));
  expect(new Set(orders).size).toBe(orders.length);
});
