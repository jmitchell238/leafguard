import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { STEP } from '../../src/sim/loop';
import { World } from '../../src/sim/world';
import { playLevel } from './bot';

const data = loadGameData();

/** The meadow's road, stretched to look like another level, so the rules can be tested before every map exists. */
function levelTwo() {
  const meadow = data.maps.find((map) => map.id === 'meadow');
  if (!meadow) throw new Error('missing meadow');
  const second = { ...meadow, id: 'second', level: { order: 2, firstRound: 11, lastRound: 20, startSeeds: 2400 } };
  return { ...data, maps: [meadow, second] };
}

test('every map file is a level: ordered, ten rounds, no overlap', () => {
  expect(data.maps.length).toBeGreaterThanOrEqual(1);
  data.maps.forEach((map, index) => {
    expect(map.level.order).toBe(index + 1);
    expect(map.level.lastRound - map.level.firstRound).toBe(9);
    expect(map.level.firstRound).toBe(index * 10 + 1);
  });
  const meadow = data.mapsById.get('meadow');
  expect(meadow?.level).toEqual({ order: 1, firstRound: 1, lastRound: 10, startSeeds: 650 });
  expect(data.mapsById.get('lily_pond')?.level.startSeeds).toEqual({ easy: 5300, normal: 6000 });
  expect(meadow?.theme).toBe('meadow');
});

test('a map starts at its first round with its own seeds on both difficulties', () => {
  const fixture = levelTwo();
  for (const difficulty of ['easy', 'normal'] as const) {
    const world = new World(fixture, 'second', difficulty);
    expect(world.round).toBe(11);
    expect(world.seeds).toBe(2400);
    expect(world.firstRound).toBe(11);
    expect(world.lastRound).toBe(20);
  }
  expect(new World(fixture, 'second', 'easy').hearts).toBe(200);
  expect(new World(fixture, 'second', 'normal').hearts).toBe(150);
});

test('startSeeds can be one number or one per difficulty', () => {
  const fixture = levelTwo();
  const second = fixture.maps[1]!;
  const split = { ...fixture, maps: [fixture.maps[0]!, { ...second, level: { ...second.level, startSeeds: { easy: 5300, normal: 6000 } } }] };
  expect(new World(split, 'second', 'easy').seeds).toBe(5300);
  expect(new World(split, 'second', 'normal').seeds).toBe(6000);
  const real = loadGameData();
  const start = (id: string, difficulty: 'easy' | 'normal') => new World(real, id, difficulty).seeds;
  expect([start('meadow', 'easy'), start('meadow', 'normal')]).toEqual([650, 650]);
  expect([start('autumn_woods', 'easy'), start('autumn_woods', 'normal')]).toEqual([2400, 2400]);
  expect([start('lily_pond', 'easy'), start('lily_pond', 'normal')]).toEqual([5300, 6000]);
  expect([start('snowy_hill', 'easy'), start('snowy_hill', 'normal')]).toEqual([9700, 11000]);
});

test('round bonus uses the real round number and victory comes after the last round of the map', () => {
  const fixture = levelTwo();
  const rounds = fixture.rounds.map(({ boss: _boss, ...round }) => ({ ...round, groups: [] }));
  const world = new World({ ...fixture, rounds }, 'second', 'easy');
  world.dispatch({ type: 'startRound' });
  world.tick(STEP);
  const first = world.events.find((event) => event.type === 'roundEnded');
  expect(first).toMatchObject({ round: 11, bonus: 111 });
  expect(world.round).toBe(12);
  expect(world.phase).toBe('idle');
  for (let n = 0; n < 8; n++) {
    world.dispatch({ type: 'startRound' });
    world.tick(STEP);
  }
  expect(world.round).toBe(20);
  expect(world.phase).toBe('idle');
  world.dispatch({ type: 'startRound' });
  world.tick(STEP);
  expect(world.phase).toBe('victory');
  expect(world.events.filter((event) => event.type === 'victory')).toHaveLength(1);
  expect(world.dispatch({ type: 'startRound' })).toEqual({ ok: false, reason: 'game_over' });
});

test('real rounds are looked up from rounds.json by real number', () => {
  const fixture = levelTwo();
  const world = new World(fixture, 'second', 'easy');
  world.dispatch({ type: 'startRound' });
  const start = world.events.find((event) => event.type === 'roundStarted');
  expect(start).toMatchObject({ round: 11 });
  expect(world.groups.length).toBe(fixture.rounds.find((round) => round.round === 11)?.groups.length);
});

test('bot check: the simple bot plays each map from its starting seeds', () => {
  const lines: string[] = [];
  const unwinnable: string[] = [];
  for (const map of data.maps) {
    for (const difficulty of ['easy', 'normal'] as const) {
      const result = playLevel(data, map.id, difficulty);
      lines.push(`${map.id} ${difficulty}: ${result.won ? 'won' : `lost in round ${result.round}`}, hearts ${result.hearts}, friends ${result.towers}, boss popped [${result.bossesPopped}] leaked [${result.bossesLeaked}]`);
      if (difficulty === 'easy' && !result.won) unwinnable.push(map.id);
    }
  }
  console.log(`BOT RESULTS\n${lines.join('\n')}`);
  expect(unwinnable, 'maps the bot cannot win on Easy').toEqual([]);
}, 120_000);
