import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  DEBUG_KEY,
  DEBUG_OPTIONS,
  anyDebug,
  changesRun,
  defaultDebug,
  openMaps,
  simDebugOf,
  type DebugOption,
  type TextStorage,
} from '../../src/save/debug';

function memory(): TextStorage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

test('changesRun is true for exactly the four switches that change how a run plays', () => {
  const changing: DebugOption[] = ['infiniteSeeds', 'friendsMaxed', 'cantLose', 'bossesOnly'];
  for (const key of DEBUG_OPTIONS) {
    const on = { ...defaultDebug(), [key]: true };
    expect(changesRun(on)).toBe(changing.includes(key));
    expect(anyDebug(on)).toBe(true);
  }
  expect(changesRun(defaultDebug())).toBe(false);
  expect(anyDebug(defaultDebug())).toBe(false);
});

test('simDebugOf passes the four run switches and leaves out map and speed switches', () => {
  const all = { ...defaultDebug(), unlockAllMaps: true, extraSpeed: true, infiniteSeeds: true, bossesOnly: true };
  expect(simDebugOf(all)).toEqual({ infiniteSeeds: true, friendsMaxed: false, cantLose: false, bossesOnly: true });
});

test('openMaps gives a fresh copy of the earned set, or every map when unlocked', () => {
  const earned = new Set(['a']);
  const result = openMaps(earned, ['a', 'b', 'c'], defaultDebug());
  expect(result).toEqual(earned);
  expect(result).not.toBe(earned);
  expect([...openMaps(earned, ['a', 'b', 'c'], { ...defaultDebug(), unlockAllMaps: true })]).toEqual(['a', 'b', 'c']);
});

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

test('switches left in storage by an old build are cleared on load and never turn a run into a test run', async () => {
  const s = memory();
  s.map.set(DEBUG_KEY, JSON.stringify({ bossesOnly: true, infiniteSeeds: true, cantLose: true, friendsMaxed: true }));
  vi.stubGlobal('localStorage', s);
  const mod = await import('../../src/save/debug');
  expect(mod.changesRun(mod.debugNow())).toBe(false);
  expect(mod.anyDebug(mod.debugNow())).toBe(false);
  expect(s.map.has(DEBUG_KEY)).toBe(false);
});

test('setDebug keeps a copy for this page only and never writes to storage', async () => {
  const s = memory();
  vi.stubGlobal('localStorage', s);
  const mod = await import('../../src/save/debug');
  const next = { ...mod.defaultDebug(), cantLose: true };
  mod.setDebug(next);
  next.cantLose = false;
  expect(mod.debugNow().cantLose).toBe(true);
  expect(s.map.size).toBe(0);
  // A new page load (fresh module) starts with everything off.
  vi.resetModules();
  const reloaded = await import('../../src/save/debug');
  expect(reloaded.anyDebug(reloaded.debugNow())).toBe(false);
});

test('with no localStorage the switches simply last for the page', async () => {
  vi.stubGlobal('localStorage', undefined);
  const mod = await import('../../src/save/debug');
  expect(mod.anyDebug(mod.debugNow())).toBe(false);
  mod.setDebug({ ...mod.defaultDebug(), extraSpeed: true });
  expect(mod.debugNow().extraSpeed).toBe(true);
});
