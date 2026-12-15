import { readSave } from './migrate';
import type { SaveData } from './types';

/** A place that can hold the save blob. Tests pass memory; the device uses IndexedDB or localStorage. */
export interface BlobStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

export interface Clock {
  now(): number;
  later(run: () => void, ms: number): void;
}

const realClock: Clock = {
  now: () => Date.now(),
  later: (run, ms) => {
    setTimeout(run, ms);
  },
};

/**
 * Load and save the device file.
 * Writes are at most one per second; a burst keeps the latest blob.
 * When `primary` is null (no IndexedDB), everything goes to `fallback`.
 */
export function createSaveStore(primary: BlobStore | null, fallback: BlobStore, clock: Clock = realClock) {
  const active = primary ?? fallback;
  let latest: SaveData | null = null;
  let writtenAt = -1000;
  let queued = false;
  let pending = Promise.resolve();

  function writeNow(): void {
    const data = latest;
    if (!data) return;
    latest = null;
    queued = false;
    writtenAt = clock.now();
    pending = pending.then(() => active.set('save', data));
  }

  return {
    async load(): Promise<SaveData> {
      const raw = await active.get('save');
      const read = readSave(raw);
      if (read.corrupt) await active.set('save.corrupt', raw);
      return read.save;
    },

    save(data: SaveData): void {
      latest = data;
      const wait = 1000 - (clock.now() - writtenAt);
      if (wait <= 0) {
        writeNow();
        return;
      }
      if (queued) return;
      queued = true;
      clock.later(() => writeNow(), wait);
    },

    /** Resolves when the last write has finished. */
    idle(): Promise<void> {
      return pending;
    },
  };
}

export type SaveStore = ReturnType<typeof createSaveStore>;
