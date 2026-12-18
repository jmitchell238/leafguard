import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { STEP } from '../../src/sim/loop';
import { priceOf, upgradePriceOf } from '../../src/sim/systems/economy';
import { spawnOne } from '../../src/sim/systems/spawn';
import { World } from '../../src/sim/world';

const data = loadGameData();
const easy = data.difficultiesById.get('easy');
const normal = data.difficultiesById.get('normal');
if (!easy || !normal) throw new Error('missing difficulty');

test('easy prices are rounded to the nearest 5 and normal prices stay at cost', () => {
  expect(priceOf(200, easy)).toBe(170);
  expect(priceOf(260, easy)).toBe(220);
  expect(priceOf(375, easy)).toBe(320);
  expect(priceOf(400, easy)).toBe(340);
  expect(priceOf(225, easy)).toBe(190);
  for (const tower of data.towers) expect(priceOf(tower.cost, normal)).toBe(tower.cost);
});

test('easy upgrades cost half rounded to 5, normal upgrades cost base', () => {
  expect(upgradePriceOf(140, easy)).toBe(70);
  expect(upgradePriceOf(90, easy)).toBe(45);
  expect(upgradePriceOf(25, easy)).toBe(15);
  expect(upgradePriceOf(5, easy)).toBe(5);
  for (const tower of data.towers) {
    for (const upgrade of tower.upgrades) {
      expect(upgradePriceOf(upgrade.cost, normal)).toBe(upgrade.cost);
      expect(upgradePriceOf(upgrade.cost, easy) % 5).toBe(0);
    }
  }
});

test('easy placement, sharp acorns, and selling', () => {
  const world = new World(data, 'meadow', 'easy');
  const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  if (!placed.ok || placed.towerUid === undefined) throw new Error('could not place squirrel');
  expect(world.seeds).toBe(480);
  const bought = world.dispatch({ type: 'upgradeTower', towerUid: placed.towerUid, path: 0 });
  expect(bought.ok).toBe(true);
  expect(world.seeds).toBe(410);
  expect(world.towers[0]?.paid).toBe(240);
  expect(world.dispatch({ type: 'sellTower', towerUid: placed.towerUid })).toEqual({ ok: true });
  expect(world.seeds).toBe(650);
  expect(world.events.some((event) => event.type === 'towerSold' && event.refund === 240)).toBe(true);
});

test('normal acorn squirrel and sharp acorns refund 255', () => {
  const world = new World(data, 'meadow', 'normal');
  const placed = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 360 });
  if (!placed.ok || placed.towerUid === undefined) throw new Error('could not place squirrel');
  expect(world.dispatch({ type: 'upgradeTower', towerUid: placed.towerUid, path: 0 }).ok).toBe(true);
  expect(world.towers[0]?.paid).toBe(340);
  world.dispatch({ type: 'sellTower', towerUid: placed.towerUid });
  expect(world.events.some((event) => event.type === 'towerSold' && event.refund === 255)).toBe(true);
});

test('round bonus is 100 plus the round number', () => {
  const bonus = (round: number) => {
    const world = new World({ ...data, rounds: [{ round, groups: [] }] }, 'meadow', 'easy');
    world.round = round;
    expect(world.dispatch({ type: 'startRound' }).ok).toBe(true);
    world.tick(STEP);
    const ended = world.events.find((event) => event.type === 'roundEnded');
    if (!ended || ended.type !== 'roundEnded') throw new Error(`round ${round} did not end`);
    return ended.bonus;
  };
  expect(bonus(1)).toBe(101);
  expect(bonus(40)).toBe(140);
});

test('a normal berry crosses the meadow about 10 percent faster', () => {
  const cross = (difficulty: 'easy' | 'normal') => {
    const world = new World(data, 'meadow', difficulty);
    world.phase = 'running';
    const index = spawnOne(world, 'berry', {});
    const start = world.time;
    const limit = Math.ceil(world.path.length / STEP);
    for (let n = 0; n < limit && world.enemies.alive[index] === 1; n++) world.tick(STEP);
    return { elapsed: world.time - start, length: world.path.length };
  };
  const easyRun = cross('easy');
  const normalRun = cross('normal');
  expect(Math.abs(easyRun.elapsed - easyRun.length / 120)).toBeLessThan(STEP);
  expect(Math.abs(normalRun.elapsed - normalRun.length / 132)).toBeLessThan(STEP);
});
