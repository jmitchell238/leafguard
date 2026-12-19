import { expect, test } from 'vitest';
import { createLogger, createRateLimiter, formatLine, type LogStore } from '../../src/platform/log';
import { buildLogText, deviceShortName, logFileName, resultText, shareSubject, shareTextFile } from '../../src/platform/logShare';

function memoryStore(): LogStore & { values: Map<string, unknown> } {
  const values = new Map<string, unknown>();
  return { values, get: async (key) => values.get(key), set: async (key, value) => void values.set(key, value) };
}

function timers() {
  const jobs: (() => void)[] = [];
  return { jobs, later: (run: () => void) => void jobs.push(run), fire: () => jobs.splice(0).forEach((run) => run()) };
}

const wall = (): Date => new Date('2026-12-18T14:03:22.123Z');

test('a line carries milliseconds since start, the wall clock, level, category and data', () => {
  const logger = createLogger({ elapsed: () => 1234.6, wall });
  logger.warn('input', 'hello', { a: 1 });
  expect(logger.lines()).toEqual(['+1235ms 2026-12-18T14:03:22.123Z WARN [input] hello {"a":1}']);
  expect(formatLine(5, wall(), 'error', 'x', 'm')).toBe('+5ms 2026-12-18T14:03:22.123Z ERROR [x] m');
});

test('the ring buffer keeps only the last lines', () => {
  const logger = createLogger({ capacity: 5, elapsed: () => 0, wall });
  for (let n = 1; n <= 700; n++) logger.log('t', `line ${n}`);
  const lines = logger.lines();
  expect(lines).toHaveLength(5);
  expect(lines[0]).toContain('line 696');
  expect(lines[4]).toContain('line 700');
});

test('lines survive a relaunch through the store, and each launch starts with a separator', async () => {
  const store = memoryStore();
  const t = timers();
  const first = createLogger({ store, wall, later: t.later });
  expect(await first.start()).toBe(1);
  first.log('a', 'one');
  t.fire();
  await first.flush();
  const second = createLogger({ store, wall, later: t.later });
  second.log('b', 'early line before start finished');
  expect(await second.start()).toBe(2);
  const text = second.text();
  expect(text).toContain('=== launch 1 ===');
  expect(text).toContain('[a] one');
  expect(text.indexOf('=== launch 2 ===')).toBeGreaterThan(text.indexOf('[a] one'));
  expect(text.indexOf('early line')).toBeGreaterThan(text.indexOf('=== launch 2 ==='));
});

test('writes are throttled to one timer at a time and flush writes at once', async () => {
  const store = memoryStore();
  const t = timers();
  const logger = createLogger({ store, wall, later: t.later });
  await logger.start();
  t.fire();
  await logger.flush();
  logger.log('a', '1');
  logger.log('a', '2');
  logger.log('a', '3');
  expect(t.jobs).toHaveLength(1);
  await logger.flush();
  expect((store.values.get('log') as string[]).some((l) => l.includes('[a] 3'))).toBe(true);
});

test('it never throws on bad data, circular data, broken stores or odd stored values', async () => {
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  const logger = createLogger({ wall, elapsed: () => Number.NaN });
  expect(() => {
    logger.log('a', 'circular', circular);
    logger.log('a', 'big int', { n: 10n });
    logger.log('a', 'getter', { get x(): number { throw new Error('no'); } });
    logger.log(undefined as unknown as string, undefined as unknown as string, undefined);
    logger.log('a', 'multi\nline\r\ntext'.repeat(500));
  }).not.toThrow();
  expect(logger.lines().every((l) => !l.includes('\n'))).toBe(true);
  const broken: LogStore = { get: () => Promise.reject(new Error('x')), set: () => Promise.reject(new Error('y')) };
  const sick = createLogger({ store: broken, wall });
  await expect(sick.start()).resolves.toBe(1);
  await expect(sick.flush()).resolves.toBeUndefined();
  const odd = memoryStore();
  odd.values.set('log', [1, null, 'ok line', { a: 1 }]);
  odd.values.set('launch', 'seven');
  const loaded = createLogger({ store: odd, wall });
  await loaded.start();
  expect(loaded.lines()[0]).toBe('ok line');
});

test('clear forgets every line, including the stored copy', async () => {
  const store = memoryStore();
  const logger = createLogger({ store, wall });
  await logger.start();
  logger.log('a', 'x');
  await logger.clear();
  expect(store.values.get('log')).toEqual([]);
  expect(logger.lines()).toHaveLength(1); // only the "cleared" note
});

test('the rate limiter lets everything through at first, then at most N a second', () => {
  const allow = createRateLimiter(2, 60_000);
  for (let t = 0; t < 59_000; t += 100) expect(allow(t)).toBe(true);
  expect(allow(60_000)).toBe(true);
  expect(allow(60_010)).toBe(true);
  expect(allow(60_020)).toBe(false);
  expect(allow(60_500)).toBe(false);
  expect(allow(61_100)).toBe(true);
});

test('share text and names: file name, subject, header and lines', () => {
  const date = new Date(2026, 11, 18, 14, 3);
  expect(logFileName('0.2.031', date)).toBe('leafguard-log-0.2.031-2026-12-18-1403.txt');
  expect(shareSubject('0.2.031', 'iPad', date)).toBe('Leafguard log 0.2.031 iPad 2026-12-18 14:03');
  const text = buildLogText({ version: '0.2.031', device: 'iPad' }, ['a', 'b']);
  expect(text.startsWith('Leafguard log\nversion: 0.2.031\ndevice: iPad\nlines: 2\n')).toBe(true);
  expect(text.endsWith('a\nb\n')).toBe(true);
  expect(deviceShortName('Mozilla/5.0 (iPad; CPU OS 17_0)')).toBe('iPad');
  expect(deviceShortName('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')).toBe('iPhone');
  expect(deviceShortName('Mozilla/5.0 (Macintosh; Intel Mac OS X)', 5)).toBe('iPad');
  expect(deviceShortName('Mozilla/5.0 (Windows NT 10.0)')).toBe('Windows');
  expect(resultText('shared')).toBe('Shared!');
});

test('sharing: file share first, then download, then clipboard; a closed sheet is not a failure', async () => {
  const file = { fileName: 'x.txt', subject: 'Leafguard log 1 iPad now', content: 'hello' };
  const calls: string[] = [];
  const make = (content: string): unknown => ({ content });
  const shared = await shareTextFile({ makeFile: make, canShare: () => true, share: async (data) => void calls.push(`share ${data.title} | ${data.text}`) }, file);
  expect(shared).toBe('shared');
  expect(calls).toEqual(['share Leafguard log | Leafguard log 1 iPad now']);
  const abort = Object.assign(new Error('closed'), { name: 'AbortError' });
  expect(await shareTextFile({ makeFile: make, share: () => Promise.reject(abort), download: () => calls.push('download') }, file)).toBe('cancelled');
  expect(calls).toHaveLength(1);
  expect(await shareTextFile({ makeFile: make, share: () => Promise.reject(new Error('NotAllowed')), download: () => calls.push('download') }, file)).toBe('downloaded');
  expect(await shareTextFile({ makeFile: make, canShare: () => false, share: async () => undefined, download: () => calls.push('download2') }, file)).toBe('downloaded');
  expect(await shareTextFile({ copy: async () => void calls.push('copy') }, file)).toBe('copied');
  expect(await shareTextFile({}, file)).toBe('failed');
});
