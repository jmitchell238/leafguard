import { createStore, get, set } from 'idb-keyval';
import { createSaveStore, type BlobStore, type SaveStore } from './saveStore';

const LOCAL: Record<string, string> = {
  save: 'leafguard.save',
  'save.corrupt': 'leafguard.save.corrupt',
  profiles: 'leafguard.profiles',
  'save.p2': 'leafguard.save.p2',
  'save.p3': 'leafguard.save.p3',
  'save.p4': 'leafguard.save.p4',
};

/** localStorage fallback. A broken JSON string is returned as-is so it can be kept. */
export function localStorageStore(): BlobStore {
  return {
    async get(key: string): Promise<unknown> {
      const text = localStorage.getItem(LOCAL[key] ?? key);
      if (text === null) return undefined;
      try {
        return JSON.parse(text) as unknown;
      } catch {
        return text;
      }
    },
    async set(key: string, value: unknown): Promise<void> {
      localStorage.setItem(LOCAL[key] ?? key, JSON.stringify(value));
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

/** Ask the browser to keep the save. Called after the first write. */
export function askToPersist(): void {
  const storage = navigator.storage;
  if (!storage?.persist) return;
  void storage.persist();
}
