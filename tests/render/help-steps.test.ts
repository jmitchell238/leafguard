import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { HELP_SPOT, helpNext, helpStartStep } from '../../src/render/ui/helpSteps';
import { SKIP_BOX } from '../../src/render/ui/HelpHand';
import { canPlace } from '../../src/sim/systems/commands';
import { World } from '../../src/sim/world';

test('help starts only on round 1 before the tutorial is done', () => {
  expect(helpStartStep(false, 1)).toBe('card');
  expect(helpStartStep(true, 1)).toBe('done');
  expect(helpStartStep(false, 5)).toBe('done');
});

test('the hand walks card, spot, play, then goes away', () => {
  let step = helpStartStep(false, 1);
  step = helpNext(step, 'selectCard');
  expect(step).toBe('spot');
  step = helpNext(step, 'clearPick');
  expect(step).toBe('card');
  step = helpNext(helpNext(step, 'selectCard'), 'placed');
  expect(step).toBe('play');
  expect(helpNext(step, 'selectCard')).toBe('play');
  expect(helpNext(step, 'roundStarted')).toBe('done');
});

test('skip and win end the help from any step, and done stays done', () => {
  for (const step of ['card', 'spot', 'play'] as const) {
    expect(helpNext(step, 'skip')).toBe('done');
    expect(helpNext(step, 'win')).toBe('done');
  }
  expect(helpNext('done', 'selectCard')).toBe('done');
});

test('the skip X is big enough to tap', () => {
  expect(SKIP_BOX.w).toBeGreaterThanOrEqual(110);
  expect(SKIP_BOX.h).toBeGreaterThanOrEqual(110);
});

test('the help spot is a legal place for the first shop friend on the meadow', () => {
  const data = loadGameData();
  const world = new World(data, 'meadow', 'easy');
  const first = world.source.towers[0]!;
  expect(first.id).toBe('acorn_squirrel');
  expect(canPlace(world, first, HELP_SPOT.x, HELP_SPOT.y)).toBe(true);
});
