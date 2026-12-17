import { expect } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { playLevel } from './bot';

/** The maps each bot-check file plays. The ten maps are split so vitest runs the files side by side. */
export const BOT_SHARDS: Record<string, string[]> = {
  'levels.test.ts': ['meadow', 'autumn_woods', 'lily_pond', 'snowy_hill'],
  'levels-bot-5-6.test.ts': ['twilight_garden', 'sandy_shore'],
  'levels-bot-7-8.test.ts': ['mushroom_hollow', 'berry_orchard'],
  'levels-bot-9-10.test.ts': ['rocky_canyon', 'cloud_castle'],
};

/** Play each map on Easy and on Normal with the simple bot. Every one must be won; the table goes to the log. */
export function expectBotWins(mapIds: string[]): void {
  const data = loadGameData();
  const lines: string[] = [];
  const lost: string[] = [];
  for (const id of mapIds) {
    for (const difficulty of ['easy', 'normal'] as const) {
      const result = playLevel(data, id, difficulty);
      lines.push(
        `${id} ${difficulty}: ${result.won ? 'won' : `lost in round ${result.round}`}, hearts ${result.hearts}, friends ${result.towers}, boss popped [${result.bossesPopped}] leaked [${result.bossesLeaked}]`,
      );
      if (!result.won) lost.push(`${id} ${difficulty}`);
    }
  }
  console.log(`BOT RESULTS\n${lines.join('\n')}`);
  expect(lost, 'maps the bot cannot win').toEqual([]);
}
