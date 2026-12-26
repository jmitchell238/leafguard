import { expect, test } from 'vitest';
import { FixedStepper, STEP } from '../../src/sim/loop';
import { mulberry32 } from '../../src/sim/rng';
import { withDailyMap } from '../../src/data/daily';
import { loadGameData } from '../../src/data/load';
import { dailyMapId } from '../../src/sim/dailyMap';
import { fromAutosave } from '../../src/sim/snapshot';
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
  expect(easy.dispatch({ type: 'placeTower', towerId: 'not_a_friend', x: 1, y: 1 })).toEqual({
    ok: false,
    reason: 'unknown_tower',
  });
});

/** A world with Auto Start on and so many hearts that a round always ends in idle, not defeat. */
function autoWorld(): World {
  const world = new World(loadGameData(), 'meadow', 'easy', { hearts: 100000 });
  world.dispatch({ type: 'setAutoStart', on: true });
  return world;
}

function playRound(world: World): void {
  world.dispatch({ type: 'startRound' });
  for (let i = 0; i < 60 * 600 && world.phase === 'running'; i++) world.tick(STEP);
  expect(world.phase).toBe('idle');
}

test('auto start waits for Play on a newly opened map', () => {
  expect(autoWorld().autoStartDue).toBe(false);
  const date = '2026-12-26';
  const daily = new World(withDailyMap(loadGameData(), date), dailyMapId(date), 'easy');
  daily.dispatch({ type: 'setAutoStart', on: true });
  expect(daily.autoStartDue).toBe(false);
});

test('auto start is due only after a round ends', () => {
  const world = autoWorld();
  playRound(world);
  expect(world.autoStartDue).toBe(true);
  expect(world.dispatch({ type: 'startRound' })).toEqual({ ok: true });
  expect(world.autoStartDue).toBe(false);
  world.tick(STEP);
  expect(world.autoStartDue).toBe(false);
});

test('a resumed run and a retried round wait for Play', () => {
  const world = autoWorld();
  playRound(world);
  const resumed = fromAutosave(world.autosave, loadGameData());
  resumed.dispatch({ type: 'setAutoStart', on: true });
  expect(resumed.autoStartDue).toBe(false);
  world.tryRoundAgain();
  expect(world.autoStartDue).toBe(false);
});

test('a round ending with auto start off does not make it due', () => {
  const world = autoWorld();
  world.dispatch({ type: 'setAutoStart', on: false });
  playRound(world);
  expect(world.autoStartDue).toBe(false);
});
