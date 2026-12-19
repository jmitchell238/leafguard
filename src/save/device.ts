import { createStore, get, set } from 'idb-keyval';
import { log, logWarn } from '../platform/log';
import { createSaveStore, type BlobStore, type SaveStore } from './saveStore';

const LOCAL: Record<string, string> = {
  save: 'leafguard.save',
  'save.corrupt': 'leafguard.save.corrupt',
  profiles: 'leafguard.profiles',
  'save.p2': 'leafguard.save.p2',
  'save.p3': 'leafguard.save.p3',
  'save.p4': 'leafguard.save.p4',
};

function localKey(key: string): string {
  return LOCAL[key] ?? `leafguard.${key}`;
}

/** localStorage fallback. A broken JSON string is returned as-is so it can be kept. */
export function localStorageStore(): BlobStore {
  return {
    async get(key: string): Promise<unknown> {
      const text = localStorage.getItem(localKey(key));
      if (text === null) return undefined;
      try {
        return JSON.parse(text) as unknown;
      } catch {
        return text;
      }
    },
    async set(key: string, value: unknown): Promise<void> {
      localStorage.setItem(localKey(key), JSON.stringify(value));
    },
  };
}

function idbStore(): BlobStore {
  const db = createStore('leafguard', 'kv');
  return {
    get: (key) => get(key, db),
    set: (key, value) => set(key, value, db),
  };
}

let opening: Promise<SaveStore> | null = null;

/** The one save store for the running game. IndexedDB when it works, otherwise localStorage. */
export function gameSave(): Promise<SaveStore> {
  opening ??= openGameSave();
  return opening;
}

async function openGameSave(): Promise<SaveStore> {
  const fallback = localStorageStore();
  if (typeof indexedDB === 'undefined') return createSaveStore(null, fallback);
  try {
    const primary = idbStore();
    await primary.get('save');
    return createSaveStore(primary, fallback);
  } catch {
    return createSaveStore(null, fallback);
  }
}

let asked = 0;
let granted = false;

/**
 * Ask the browser to keep the save (it may clear site data otherwise). Called on the first tap and after saves;
 * once granted, or after a few refusals, it stops asking. The answer is logged.
 */
export function askToPersist(): Promise<boolean | null> {
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage;
  if (!storage?.persist || granted || asked >= 3) return Promise.resolve(granted ? true : null);
  asked += 1;
  return storage
    .persist()
    .then((ok) => {
      granted = ok;
      log('storage', 'persist() asked', { try: asked, granted: ok });
      return ok;
    })
    .catch((error: unknown) => {
      logWarn('storage', 'persist() failed', { error: String(error) });
      return null;
    });
}
