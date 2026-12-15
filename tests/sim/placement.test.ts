import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { priceOf } from '../../src/sim/systems/economy';
import { World } from '../../src/sim/world';

const data = loadGameData();

function meadow(seeds?: number): World {
  return new World(data, 'meadow', 'easy', seeds === undefined ? {} : { seeds });
}

test('the path, the pond, and the play area decide the spot', () => {
  const world = meadow();
  const squirrel = data.towers.find((tower) => tower.id === 'acorn_squirrel');
  if (!squirrel) throw new Error('missing acorn_squirrel');
  const place = (x: number, y: number) => world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x, y });

  expect(place(500, 283).ok).toBe(true);
  expect(place(500, 281)).toEqual({ ok: false, reason: 'bad_spot' });
  expect(place(500, 220)).toEqual({ ok: false, reason: 'bad_spot' });
  expect(place(700, 670)).toEqual({ ok: false, reason: 'bad_spot' });
  expect(place(700, 450).ok).toBe(true);
  expect(place(300, 90)).toEqual({ ok: false, reason: 'bad_spot' });
  expect(place(1350, 400)).toEqual({ ok: false, reason: 'bad_spot' });

  const first = world.towers[0];
  if (!first) throw new Error('first squirrel was not placed');
  expect(place(first.x + 55, first.y)).toEqual({ ok: false, reason: 'bad_spot' });
  expect(place(first.x + 57, first.y).ok).toBe(true);
  expect(world.towers).toHaveLength(3);
  expect(world.towers[0]).toMatchObject({
    towerId: 'acorn_squirrel',
    targetMode: 'first',
    tiers: [0, 0, 0],
    paid: priceOf(squirrel.cost, data.difficultiesById.get('easy') ?? { priceMult: 0.85 }),
  });
  expect(world.events.some((event) => event.type === 'towerPlaced')).toBe(true);
});

test('a friend is not bought when the seeds are short', () => {
  const price = priceOf(200, data.difficultiesById.get('easy') ?? { priceMult: 0.85 });
  const world = meadow(price - 1);
  const result = world.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 500, y: 283 });
  expect(result).toEqual({ ok: false, reason: 'not_enough_seeds' });
  expect(world.seeds).toBe(price - 1);
  expect(world.towers).toHaveLength(0);
  expect(world.events).toHaveLength(0);
});
