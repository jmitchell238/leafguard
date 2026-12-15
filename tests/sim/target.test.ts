import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { spawnOne } from '../../src/sim/systems/spawn';
import { pickTarget } from '../../src/sim/systems/target';
import { World } from '../../src/sim/world';

const data = loadGameData();

function world(): World {
  return new World(data, 'meadow', 'easy');
}

function at(game: World, id: string, distance: number): number {
  return spawnOne(game, id, {}, distance);
}

test('first, last, close, and strong pick the gloop the rule names', () => {
  const game = world();
  const far = at(game, 'berry', 300);
  const mid = at(game, 'berry', 200);
  const near = at(game, 'berry', 100);
  const spot = game.path.pointAt(200);
  game.hash.rebuild(game.enemies);
  const scratch: number[] = [];
  const pick = (mode: 'first' | 'last' | 'close' | 'strong') =>
    pickTarget(game, spot[0], spot[1], 400, mode, 'poke', false, game.hash, scratch);
  expect(pick('first')).toBe(far);
  expect(pick('last')).toBe(near);
  expect(pick('close')).toBe(mid);

  game.enemies.free(far);
  game.enemies.free(mid);
  game.enemies.free(near);
  const weak = at(game, 'berry', 100);
  const middle = at(game, 'blueberry', 200);
  const tough = at(game, 'lime', 300);
  game.hash.rebuild(game.enemies);
  expect(pick('strong')).toBe(tough);

  game.enemies.free(weak);
  game.enemies.free(middle);
  game.enemies.free(tough);
  const early = at(game, 'berry', 100);
  const late = at(game, 'berry', 300);
  at(game, 'berry', 200);
  game.hash.rebuild(game.enemies);
  expect(pick('strong')).toBe(late);
  expect(pick('strong')).not.toBe(early);
});

test('sneaky, immune, and out-of-range gloops are skipped', () => {
  const game = world();
  const hidden = spawnOne(game, 'berry', { sneaky: true }, 0);
  const berry = data.enemies.find((enemy) => enemy.id === 'berry');
  if (!berry) throw new Error('missing berry');
  game.enemies.x[hidden] = 500;
  game.enemies.y[hidden] = 400;
  game.hash.rebuild(game.enemies);
  const scratch: number[] = [];
  const range = 100;
  expect(pickTarget(game, 500, 400, range, 'first', 'poke', false, game.hash, scratch)).toBe(-1);
  expect(pickTarget(game, 500, 400, range, 'first', 'poke', true, game.hash, scratch)).toBe(hidden);

  const shadow = spawnOne(game, 'shadow', {}, 0);
  game.enemies.x[shadow] = 500;
  game.enemies.y[shadow] = 400;
  game.hash.rebuild(game.enemies);
  expect(pickTarget(game, 500, 400, range, 'first', 'boom', true, game.hash, scratch)).toBe(hidden);
  expect(pickTarget(game, 500, 400, range, 'strong', 'boom', false, game.hash, scratch)).toBe(-1);

  const inside = spawnOne(game, 'berry', {}, 0);
  const outside = spawnOne(game, 'berry', {}, 0);
  game.enemies.x[inside] = 500 + range + berry.radius;
  game.enemies.y[inside] = 800;
  game.enemies.x[outside] = 500 + range + berry.radius + 1;
  game.enemies.y[outside] = 800;
  game.hash.rebuild(game.enemies);
  expect(pickTarget(game, 500, 800, range, 'first', 'poke', false, game.hash, scratch)).toBe(inside);
});
