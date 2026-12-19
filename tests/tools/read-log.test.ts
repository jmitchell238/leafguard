import { expect, test } from 'vitest';
import { format, parseLine, summarize } from '../../tools/read-log.mjs';

const line = (ms: number, time: string, level: string, cat: string, msg: string): string => `+${ms}ms 2026-12-18T${time}Z ${level} [${cat}] ${msg}`;

const SAMPLE = [
  '=== launch 1 === 2026-12-18T14:00:00.000Z',
  line(10, '14:00:00.010', 'INFO', 'start', 'launch 1'),
  line(500, '14:00:00.500', 'INFO', 'input', 'scene=Title input.enabled=false {"active":true}'),
  line(900, '14:00:00.900', 'WARN', 'tap', 'LOST TAP: the canvas got a tap but no Phaser scene saw it {"scenes":"Title:active:input=false"}'),
  line(1000, '14:00:01.000', 'WARN', 'tap', 'LOST TAP: the canvas got a tap but no Phaser scene saw it'),
  line(9000, '14:00:09.000', 'INFO', 'input', 'scene=Title input.enabled=true'),
  line(9500, '14:00:09.500', 'INFO', 'run', 'run #1 start {"map":"meadow","difficulty":"easy","player":"p1","from":"fresh"}'),
  line(9600, '14:00:09.600', 'INFO', 'run', 'run #1 round start 9/10 {"abs":9,"enemies":30}'),
  line(9700, '14:00:09.700', 'INFO', 'run', 'run #1 round end 9/10 {"abs":9,"bonus":100}'),
  line(9800, '14:00:09.800', 'INFO', 'run', 'run #1 round start 10/10 {"abs":10,"enemies":40}'),
  line(9900, '14:00:09.900', 'INFO', 'run', 'run #1 round start 10/10 {"abs":10,"enemies":40}'),
  line(9950, '14:00:09.950', 'ERROR', 'error', 'boom'),
  '=== launch 2 === 2026-12-18T14:05:00.000Z',
  line(5, '14:05:00.005', 'INFO', 'start', 'launch 2'),
].join('\n');

test('a log line is parsed into its parts and a non-line gives null', () => {
  const entry = parseLine(line(12, '14:00:00.012', 'INFO', 'tap', 'hello {"a":1}'));
  expect(entry).toMatchObject({ ms: 12, level: 'INFO', cat: 'tap', msg: 'hello {"a":1}' });
  expect(parseLine('garbage')).toBeNull();
});

test('the summary counts launches, issues, lost taps and input-off periods', () => {
  const s = summarize(SAMPLE);
  expect(s.launches.map((l) => l.n)).toEqual([1, 2]);
  expect(s.launches[0]).toMatchObject({ errors: 1, warnings: 2, lostTaps: 2 });
  expect(s.lostTaps).toHaveLength(2);
  expect(s.spans).toEqual([expect.objectContaining({ scene: 'Title', ms: 8500 })]);
});

test('a round started twice with no defeat in between is flagged as repeated', () => {
  const s = summarize(SAMPLE);
  expect(s.runs).toHaveLength(1);
  expect(s.runs[0]!.rounds.map((r) => r.shown)).toEqual([9, 10, 10]);
  expect(s.runs[0]!.repeats).toEqual([expect.objectContaining({ shown: 10, afterDefeat: false })]);
  const text = format(s);
  expect(text).toContain('REPEATED round 10');
  expect(text).toContain('Title input was off for 8.5s');
  expect(text).toContain('Last ');
});

test('a retry after a defeat is not an alarm, and an empty text still formats', () => {
  const text = [
    '=== launch 1 === x',
    line(1, '14:00:00.001', 'INFO', 'run', 'run #1 start {"map":"meadow"}'),
    line(2, '14:00:00.002', 'INFO', 'run', 'run #1 round start 3/10 {"abs":3}'),
    line(3, '14:00:00.003', 'INFO', 'run', 'run #1 DEFEAT {"map":"meadow"}'),
    line(4, '14:00:00.004', 'INFO', 'run', 'run #1 round start 3/10 {"abs":3}'),
  ].join('\n');
  expect(summarize(text).runs[0]!.repeats).toEqual([expect.objectContaining({ afterDefeat: true })]);
  expect(format(summarize(''))).toContain('Launches: 0');
});
