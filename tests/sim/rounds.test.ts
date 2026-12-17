import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { STEP } from '../../src/sim/loop';
import { World } from '../../src/sim/world';

function withinTick(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(STEP + 1e-6);
}

test('round 1 on Easy spawns, walks, and pays the round bonus', () => {
  const data = loadGameData();
  const world = new World(data, 'meadow', 'easy');
  const length = world.path.length;
  expect(world.dispatch({ type: 'startRound' })).toEqual({ ok: true });
  expect(world.dispatch({ type: 'startRound' })).toEqual({ ok: false, reason: 'round_running' });

  const spawns: number[] = [];
  let firstLeak = -1;
  for (let guard = 0; guard < 20000 && world.phase === 'running'; guard++) {
    const before = world.enemies.count;
    const hearts = world.hearts;
    world.tick(STEP);
    if (world.enemies.count > before) spawns.push(world.time - STEP);
    if (firstLeak < 0 && world.hearts < hearts) firstLeak = world.time;
  }

  expect(spawns).toHaveLength(20);
  withinTick(spawns[0] ?? -1, 0);
  withinTick(spawns[19] ?? -1, 11.4);
  withinTick(firstLeak, length / 120);
  expect(world.hearts).toBe(180);
  expect(world.seeds).toBe(751);
  expect(world.phase).toBe('idle');
  expect(world.round).toBe(2);
});

function leakedBeforeRound(data: ReturnType<typeof loadGameData>, difficulty: 'easy' | 'normal'): World {
  const world = new World(data, 'meadow', difficulty);
  let early = 0;
  for (let guard = 0; guard < 200000 && world.phase !== 'defeat'; guard++) {
    if (world.phase === 'idle') world.dispatch({ type: 'startRound' });
    const hearts = world.hearts;
    const round = world.round;
    world.tick(STEP);
    if (world.hearts < hearts && round <= 4) early += hearts - world.hearts;
  }
  expect(world.phase).toBe('defeat');
  expect(world.hearts).toBe(0);
  expect(world.round).toBe(5);
  expect(early).toBe(145);
  return world;
}

test('rounds 1 to 4 leak 145 and round 5 is defeat on Easy and Normal', () => {
  const data = loadGameData();
  leakedBeforeRound(data, 'easy');
  leakedBeforeRound(data, 'normal');
});

/** The meadow stretched over all 40 rounds, so the whole round table can be played in one go. */
function allFortyRounds() {
  const data = loadGameData();
  const meadow = data.maps.find((map) => map.id === 'meadow');
  if (!meadow) throw new Error('missing meadow');
  const full = { ...meadow, level: { ...meadow.level, firstRound: 1, lastRound: 40 } };
  return { ...data, maps: [full] };
}

function playAll(difficulty: 'easy' | 'normal', hearts: number): World {
  const world = new World(allFortyRounds(), 'meadow', difficulty, { hearts });
  let maxRound39 = 0;
  for (let guard = 0; guard < 800000 && world.phase !== 'victory' && world.phase !== 'defeat'; guard++) {
    if (world.phase === 'idle') world.dispatch({ type: 'startRound' });
    world.tick(STEP);
    if (world.round === 39) maxRound39 = Math.max(maxRound39, world.enemies.count);
  }
  expect(maxRound39).toBeLessThanOrEqual(4096);
  expect(maxRound39).toBeGreaterThan(0);
  return world;
}

test('every round leaks the full normal and easy totals', () => {
  const normal = playAll('normal', 1_000_000);
  expect(normal.phase).toBe('victory');
  // With nobody defending, the four bosses leak their fixed 40 + 60 + 80 + 100 hearts, and Big Berry's shed berries leak too.
  expect(normal.hearts).toBe(985861);
  const easy = playAll('easy', 1_000_000);
  expect(easy.phase).toBe('victory');
  expect(easy.hearts).toBe(985901);
}, 60_000);
