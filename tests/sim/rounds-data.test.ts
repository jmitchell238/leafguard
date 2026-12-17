import { expect, test } from 'vitest';
import roundsJson from '../../data/rounds.json';
import type { RoundDef } from '../../src/data/schema';
import { buildRoundReport } from '../../tools/rounds-report';

const tableRbe = [
  20, 30, 35, 60, 60, 60, 76, 92, 99, 132, 108, 135, 110, 220, 140, 170, 200, 141, 258, 257, 340, 286,
  380, 350, 212, 270, 365, 410, 460, 475, 580, 520, 510, 630, 835, 780, 800, 800, 1080, 1330,
];

test('the round report matches the spawned RBE table', () => {
  const report = buildRoundReport();
  // Rounds 1 to 40 are exactly the table; rounds 41 to 100 follow and only ever grow the totals.
  expect(report.rows.slice(0, 40).map((row) => row.rbe)).toEqual(tableRbe);
  expect(report.rows).toHaveLength(100);

  const cumulative = (through: number) =>
    report.rows.filter((row) => row.round <= through).reduce((sum, row) => sum + row.rbe, 0);
  expect(cumulative(5)).toBe(205);
  expect(cumulative(10)).toBe(664);
  expect(cumulative(20)).toBe(2403);
  expect(cumulative(40)).toBe(13816);
});

test('spawn windows are ordered and round 40 finishes spawning before 70 seconds', () => {
  const rounds = roundsJson as RoundDef[];
  for (const round of rounds) {
    for (const group of round.groups) {
      expect(group.start, `round ${round.round}`).toBeLessThanOrEqual(group.end);
    }
  }
  const report = buildRoundReport();
  const last = report.rows.find((row) => row.round === 40);
  expect(last?.spawnSeconds).toBeLessThan(70);
});
