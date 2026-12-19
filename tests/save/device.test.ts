import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { decodeBlob } from '../../src/save/codec';

function fakeLocalStorage(): Storage & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
    key: () => null,
    length: 0,
  } as unknown as Storage & { map: Map<string, string> };
}

let store: ReturnType<typeof fakeLocalStorage>;
beforeEach(() => {
  vi.resetModules();
  store = fakeLocalStorage();
  vi.stubGlobal('localStorage', store);
});
afterEach(() => vi.unstubAllGlobals());

test('localStorage store maps keys, round-trips JSON and returns undefined when empty', async () => {
  const { localStorageStore } = await import('../../src/save/device');
  const s = localStorageStore();
  expect(await s.get('save')).toBeUndefined();
  await s.set('save', { a: 1 });
  expect(store.map.get('leafguard.save')).toBe('{"a":1}');
  expect(await s.get('save')).toEqual({ a: 1 });
  await s.set('other', 5);
  expect(store.map.get('leafguard.other')).toBe('5');
});

test('a broken JSON string comes back as the raw text so it can be kept', async () => {
  const { localStorageStore } = await import('../../src/save/device');
  store.map.set('leafguard.save', '{nope');
  expect(await localStorageStore().get('save')).toBe('{nope');
});

test('without IndexedDB the game save works through localStorage and is shared', async () => {
  vi.stubGlobal('indexedDB', undefined);
  const { gameSave } = await import('../../src/save/device');
  const a = await gameSave();
  const b = await gameSave();
  expect(a).toBe(b);
  const loaded = await a.load();
  expect(loaded.version).toBe(1);
  expect(loaded.tutorialDone).toBe(false);
});

test('a broken IndexedDB falls back to localStorage', async () => {
  vi.stubGlobal('indexedDB', {});
  vi.doMock('idb-keyval', () => ({
    createStore: () => {
      throw new Error('blocked');
    },
    get: () => Promise.reject(new Error('blocked')),
    set: () => Promise.reject(new Error('blocked')),
  }));
  const { gameSave } = await import('../../src/save/device');
  const save = await gameSave();
  expect((await save.load()).version).toBe(1);
  vi.doUnmock('idb-keyval');
});

test('a working IndexedDB is used as the primary store', async () => {
  vi.stubGlobal('indexedDB', {});
  const kv = new Map<string, unknown>();
  vi.doMock('idb-keyval', () => ({
    createStore: () => ({}),
    get: (key: string) => Promise.resolve(kv.get(key)),
    set: (key: string, value: unknown) => {
      kv.set(key, value);
      return Promise.resolve();
    },
  }));
  const { gameSave } = await import('../../src/save/device');
  const save = await gameSave();
  const data = await save.load();
  data.tutorialDone = true;
  save.save(data);
  await save.idle();
  expect((decodeBlob(kv.get('save')) as { value: { tutorialDone: boolean } }).value.tutorialDone).toBe(true);
  expect(store.map.has('leafguard.save')).toBe(false);
  vi.doUnmock('idb-keyval');
});

test('askToPersist asks once when the browser can, and is quiet when it cannot', async () => {
  const { askToPersist } = await import('../../src/save/device');
  vi.stubGlobal('navigator', {});
  expect(() => askToPersist()).not.toThrow();
  const persist = vi.fn(() => Promise.resolve(true));
  vi.stubGlobal('navigator', { storage: { persist } });
  askToPersist();
  expect(persist).toHaveBeenCalledTimes(1);
});
