import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import type { RoundDef } from '../../src/data/schema';
import { STEP } from '../../src/sim/loop';
import { World } from '../../src/sim/world';

const data = loadGameData();

function worldWith(rounds: RoundDef[], hearts = 200): World {
  return new World({ ...data, rounds }, 'meadow', 'easy', { hearts });
}

function run(world: World, seconds: number): void {
  const steps = Math.ceil(seconds / STEP);
  for (let n = 0; n < steps && world.phase === 'running'; n++) world.tick(STEP);
}

test('victory is emitted once, and only after the last round', () => {
  const early = worldWith([{ round: 1, groups: [] }]);
  expect(early.dispatch({ type: 'startRound' }).ok).toBe(true);
  early.tick(STEP);
  expect(early.phase).toBe('idle');
  expect(early.events.some((event) => event.type === 'victory')).toBe(false);

  const last = worldWith([{ round: 40, groups: [] }]);
  last.round = 40;
  expect(last.dispatch({ type: 'startRound' }).ok).toBe(true);
  last.tick(STEP);
  last.tick(STEP);
  const victories = last.events.filter((event) => event.type === 'victory');
  expect(victories).toHaveLength(1);
  expect(last.phase).toBe('victory');
});

test('defeat is emitted once and spawning stops', () => {
  const world = worldWith(
    [
      {
        round: 1,
        groups: [
          { enemy: 'berry', count: 1, start: 0, end: 0 },
          { enemy: 'berry', count: 3, start: 50, end: 52 },
        ],
      },
    ],
    1,
  );
  expect(world.dispatch({ type: 'startRound' }).ok).toBe(true);
  run(world, 80);
  for (let n = 0; n < 120; n++) world.tick(STEP);
  const defeats = world.events.filter((event) => event.type === 'defeat');
  const spawned = world.events.filter((event) => event.type === 'enemySpawned');
  expect(defeats).toHaveLength(1);
  expect(world.phase).toBe('defeat');
  expect(world.hearts).toBe(0);
  expect(spawned).toHaveLength(1);
});
