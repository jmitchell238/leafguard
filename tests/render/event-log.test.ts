import { expect, test } from 'vitest';
import { eventLogLines, type EventLogContext } from '../../src/render/eventLog';
import type { SimEvent } from '../../src/sim/types';

const ctx: EventLogContext = {
  tag: 'run #2', mapId: 'meadow', first: 31, total: 10, seeds: 500, hearts: 140, friends: 4, enemies: 40, bosses: ['boss_a'], round: 40, stars: 2,
  isBoss: (id) => id === 'boss_a', backpack: { snail_shell: 3 },
};

test('round start and end show the level-relative number and the absolute one', () => {
  const lines = eventLogLines([{ type: 'roundStarted', round: 40 }, { type: 'roundEnded', round: 40, bonus: 100 }], ctx);
  expect(lines.map((l) => l.message)).toEqual(['run #2 round start 10/10', 'run #2 round end 10/10']);
  expect(lines[0]!.data).toMatchObject({ abs: 40, enemies: 40, bosses: ['boss_a'] });
});

test('boss, victory, defeat and power-up events are logged; ordinary pops are not', () => {
  const events = [
    { type: 'enemyPopped', uid: 1, enemyId: 'berry', x: 0, y: 0, seeds: 1 },
    { type: 'enemyPopped', uid: 2, enemyId: 'boss_a', x: 0, y: 0, seeds: 1 },
    { type: 'enemyLeaked', uid: 2, enemyId: 'boss_a', hearts: 3 },
    { type: 'bossSpawned', uid: 2, enemyId: 'boss_a' },
    { type: 'powerupUsed', powerupId: 'snail_shell' },
    { type: 'victory' },
    { type: 'defeat' },
  ] as SimEvent[];
  const lines = eventLogLines(events, ctx);
  expect(lines.map((l) => l.message)).toEqual(['boss popped', 'boss leaked', 'boss spawned', 'power-up used', 'run #2 VICTORY', 'run #2 DEFEAT']);
  expect(lines[1]!.level).toBe('warn');
  expect(eventLogLines([], ctx)).toEqual([]);
});
