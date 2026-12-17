import { test } from 'vitest';
import { BOT_SHARDS, expectBotWins } from './botCheck';

test('bot check: the simple bot wins these maps on Easy and on Normal', () => {
  expectBotWins(BOT_SHARDS['levels-bot-9-10.test.ts']!);
}, 600_000);
