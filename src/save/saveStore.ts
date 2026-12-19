import { readSave } from './migrate';
import { PROFILES_KEY, addPlayer, defaultProfiles, profilesFrom, saveKeyFor, switchPlayer, type Profiles } from './profiles';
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
  let latest: { key: string; data: SaveData } | null = null;
  let writtenAt = -1000;
  let queued = false;
  let pending = Promise.resolve();
  let profiles: Profiles = defaultProfiles();

  function writeNow(): void {
    const job = latest;
    if (!job) return;
    latest = null;
    queued = false;
    writtenAt = clock.now();
    pending = pending.then(() => active.set(job.key, job.data));
  }

  async function loadKey(key: string): Promise<SaveData> {
    const raw = await active.get(key);
    const read = readSave(raw);
    if (read.corrupt) await active.set(`${key}.corrupt`, raw);
    return read.save;
  }

  return {
    /** Load the player list, then the current player's save. */
    async load(): Promise<SaveData> {
      profiles = profilesFrom(await active.get(PROFILES_KEY));
      return loadKey(saveKeyFor(profiles.current));
    },

    /** The players and who is current (valid after load). */
    profiles(): Profiles {
      return profiles;
    },

    /** Write the current player's save. */
    save(data: SaveData): void {
      latest = { key: saveKeyFor(profiles.current), data };
      const wait = 1000 - (clock.now() - writtenAt);
      if (wait <= 0) {
        writeNow();
        return;
      }
      if (queued) return;
      queued = true;
      clock.later(() => writeNow(), wait);
    },

    /** Finish the pending write, make another player current, remember that, and load their save. */
    async switchTo(id: string): Promise<SaveData> {
      writeNow();
      await pending;
      profiles = switchPlayer(profiles, id);
      pending = pending.then(() => active.set(PROFILES_KEY, profiles));
      await pending;
      return loadKey(saveKeyFor(profiles.current));
    },

    /** Add the next player (up to 4). The current player does not change. */
    async addPlayer(): Promise<Profiles> {
      profiles = addPlayer(profiles);
      pending = pending.then(() => active.set(PROFILES_KEY, profiles));
      await pending;
      return profiles;
    },

    /** Resolves when the last write has finished. */
    idle(): Promise<void> {
      return pending;
    },
  };
}

export type SaveStore = ReturnType<typeof createSaveStore>;
