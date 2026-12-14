import { expect, test } from 'vitest';
import { FixedStepper, STEP } from '../../src/sim/loop';
import { mulberry32 } from '../../src/sim/rng';
import { loadGameData } from '../../src/data/load';
import { World } from '../../src/sim/world';

test('fixed stepper respects speed and drops a long backlog', () => {
  const stepper = new FixedStepper();
  stepper.speed = 1;
  expect(stepper.advance(1 / 60)).toBe(1);
  expect(stepper.advance(1 / 30)).toBe(2);
  stepper.speed = 3;
  expect(stepper.advance(1 / 60)).toBe(3);
  stepper.speed = 0;
  expect(stepper.advance(1 / 60)).toBe(0);
  stepper.speed = 1;
  expect(stepper.advance(10)).toBe(12);
  expect(stepper.advance(0)).toBe(0);
});

test('six hundred steps is ten seconds', () => {
  const world = new World(loadGameData(), 'meadow', 'easy');
  for (let i = 0; i < 600; i++) world.tick(STEP);
  expect(Math.abs(world.time - 10)).toBeLessThan(1e-9);
});

test('mulberry32 repeats for a seed and changes across seeds', () => {
  const first = mulberry32(12);
  const again = mulberry32(12);
  const other = mulberry32(99);
  const a = [first(), first(), first(), first(), first()];
  const b = [again(), again(), again(), again(), again()];
  const c = [other(), other(), other(), other(), other()];
  expect(a).toEqual(b);
  expect(a).not.toEqual(c);
});

test('a new world uses the difficulty starting values', () => {
  const data = loadGameData();
  const easy = new World(data, 'meadow', 'easy');
  expect(easy.seeds).toBe(650);
  expect(easy.hearts).toBe(200);
  expect(easy.round).toBe(1);
  expect(easy.phase).toBe('idle');
  const normal = new World(data, 'meadow', 'normal');
  expect(normal.hearts).toBe(150);
  expect(easy.dispatch({ type: 'setSpeed', speed: 3 })).toEqual({ ok: true });
  expect(easy.speed).toBe(3);
  expect(easy.dispatch({ type: 'setAutoStart', on: true })).toEqual({ ok: true });
  expect(easy.autoStart).toBe(true);
  expect(easy.dispatch({ type: 'placeTower', towerId: 'acorn_squirrel', x: 1, y: 1 })).toEqual({
    ok: false,
    reason: 'unknown_tower',
  });
});
