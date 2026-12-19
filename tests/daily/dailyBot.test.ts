import { expect, test } from 'vitest';
import { withDailyMap } from '../../src/data/daily';
import { loadGameData } from '../../src/data/load';
import { addDays } from '../../src/platform/today';
import { dailyMapId } from '../../src/sim/dailyMap';
import { playLevel } from '../sim/bot';

/** The simple bot must win a Daily Surprise on Easy. Ten dates: the first eight in a row, then two more with a fork. */
test('bot check: the simple bot wins the generated map on Easy for a sample of dates', () => {
  const data = loadGameData();
  const dates = Array.from({ length: 8 }, (_, n) => addDays('2026-12-18', n));
  // Two days with two roads, found from the dates after, so the fork is always in the sample.
  for (let n = 8; dates.length < 10 && n < 200; n++) {
    const date = addDays('2026-12-18', n);
    if (withDailyMap(data, date).mapsById.get(dailyMapId(date))!.paths.length === 2) dates.push(date);
  }
  expect(dates).toHaveLength(10);
  const lost: string[] = [];
  const lines: string[] = [];
  for (const date of dates) {
    const withMap = withDailyMap(data, date);
    const map = withMap.mapsById.get(dailyMapId(date))!;
    const result = playLevel(withMap, map.id, 'easy');
    lines.push(`${date} ${map.theme} band ${map.level.order} roads ${map.paths.length}: ${result.won ? 'won' : `lost in round ${result.round}`}, hearts ${result.hearts}, friends ${result.towers}`);
    if (!result.won) lost.push(date);
  }
  console.log(`DAILY BOT RESULTS\n${lines.join('\n')}`);
  expect(lost, 'dates the bot cannot win').toEqual([]);
}, 600_000);
