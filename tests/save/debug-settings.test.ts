import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  DEBUG_KEY,
  DEBUG_OPTIONS,
  anyDebug,
  changesRun,
  defaultDebug,
  loadDebug,
  openMaps,
  saveDebug,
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

test('loadDebug with no storage, bad JSON, a non-object or non-true values is all Off', () => {
  expect(loadDebug(null)).toEqual(defaultDebug());
  const s = memory();
  s.map.set(DEBUG_KEY, '{oops');
  expect(loadDebug(s)).toEqual(defaultDebug());
  s.map.set(DEBUG_KEY, '5');
  expect(loadDebug(s)).toEqual(defaultDebug());
  s.map.set(DEBUG_KEY, 'null');
  expect(loadDebug(s)).toEqual(defaultDebug());
  s.map.set(DEBUG_KEY, JSON.stringify({ cantLose: 'true', bossesOnly: 1, infiniteSeeds: true, extra: true }));
  expect(loadDebug(s)).toEqual({ ...defaultDebug(), infiniteSeeds: true });
});

test('saveDebug writes only when something is on, removes the key when all Off, and survives a full store', () => {
  const s = memory();
  saveDebug(s, { ...defaultDebug(), extraSpeed: true });
  expect(JSON.parse(s.map.get(DEBUG_KEY)!)).toMatchObject({ extraSpeed: true });
  saveDebug(s, defaultDebug());
  expect(s.map.has(DEBUG_KEY)).toBe(false);
  expect(() => saveDebug(null, defaultDebug())).not.toThrow();
  const full: TextStorage = {
    getItem: () => null,
    setItem: () => {
      throw new Error('quota');
    },
    removeItem: () => undefined,
  };
  expect(() => saveDebug(full, { ...defaultDebug(), cantLose: true })).not.toThrow();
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

test('debugNow reads the device once and setDebug stores a copy under its own key', async () => {
  const s = memory();
  s.map.set(DEBUG_KEY, JSON.stringify({ bossesOnly: true }));
  vi.stubGlobal('localStorage', s);
  const mod = await import('../../src/save/debug');
  expect(mod.debugNow().bossesOnly).toBe(true);
  const next = { ...mod.defaultDebug(), cantLose: true };
  mod.setDebug(next);
  next.cantLose = false;
  expect(mod.debugNow().cantLose).toBe(true);
  expect(JSON.parse(s.map.get(DEBUG_KEY)!)).toMatchObject({ cantLose: true });
  mod.setDebug(mod.defaultDebug());
  expect(s.map.has(DEBUG_KEY)).toBe(false);
});

test('with no localStorage the switches simply last for the page', async () => {
  vi.stubGlobal('localStorage', undefined);
  const mod = await import('../../src/save/debug');
  expect(mod.anyDebug(mod.debugNow())).toBe(false);
  mod.setDebug({ ...mod.defaultDebug(), extraSpeed: true });
  expect(mod.debugNow().extraSpeed).toBe(true);
});

test('a localStorage that throws on access is treated as missing', async () => {
  vi.stubGlobal('localStorage', undefined);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('denied');
    },
  });
  const mod = await import('../../src/save/debug');
  expect(mod.anyDebug(mod.debugNow())).toBe(false);
  Reflect.deleteProperty(globalThis, 'localStorage');
});
