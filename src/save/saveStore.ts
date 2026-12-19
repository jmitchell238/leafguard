import { log, logError, logWarn } from '../platform/log';
import { buildBackup, type Backup } from './backup';
import { decodeBlob, encodeBlob } from './codec';
import { readSave, salvageSave } from './migrate';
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

/** The '.prev' copy (the last good blob) is refreshed at most this often, so it stays a real step back. */
const PREV_EVERY_MS = 10 * 60 * 1000;

type LoadState = 'none' | 'loading' | 'ok' | 'failed';

/**
 * Load and save the device file.
 * Every blob is stored as "LG1:" + base64 JSON + checksum (older plain objects still load).
 * Writes are at most one per second; a burst keeps the latest blob; `flush()` writes it at once.
 * The last good blob is kept under '<key>.prev'; a blob that cannot be read is kept under '<key>.corrupt'.
 * Nothing is written for a player whose save failed to load, so defaults can never replace real progress.
 * When `primary` is null (no IndexedDB), everything goes to `fallback`.
 */
export function createSaveStore(primary: BlobStore | null, fallback: BlobStore, clock: Clock = realClock) {
  const active = primary ?? fallback;
  let latest: { key: string; data: SaveData; why: string } | null = null;
  let writtenAt = -1000;
  let queued = false;
  let pending: Promise<void> = Promise.resolve();
  let profiles: Profiles = defaultProfiles();
  let state: LoadState = 'none';
  let everLoaded = false;
  /** A save() made while a load was running: it waits, then goes to the right player. */
  let held: { key: string | null; data: SaveData; why: string } | null = null;
  const prevAt = new Map<string, number>();

  function enqueue(job: () => Promise<void>): Promise<void> {
    // One failed write must not stop every later one.
    pending = pending.then(job).catch((error: unknown) => {
      logError('save', 'write failed', { error: String(error) });
    });
    return pending;
  }

  async function writeBlob(key: string, data: unknown, label: string): Promise<void> {
    const now = clock.now();
    if (now - (prevAt.get(key) ?? -Infinity) >= PREV_EVERY_MS) {
      const existing = await active.get(key);
      const decoded = decodeBlob(existing);
      if (existing !== undefined && existing !== null && decoded.ok && decoded.value !== undefined) {
        await active.set(`${key}.prev`, existing);
        prevAt.set(key, now);
      }
    }
    const blob = encodeBlob(data);
    await active.set(key, blob);
    log('save', `written ${label}`, { key, bytes: blob.length });
  }

  function writeNow(): void {
    const job = latest;
    if (!job) return;
    latest = null;
    queued = false;
    writtenAt = clock.now();
    void enqueue(() => writeBlob(job.key, job.data, `${job.key} (${job.why})`));
  }

  /** Read a blob: the main copy, else (once, from the old place) the fallback, else '.prev', else give up. */
  async function readGood<T>(key: string, accept: (value: unknown) => T | null, empty: () => T, rescue?: (value: unknown) => T | null): Promise<T> {
    let raw = await active.get(key);
    if ((raw === undefined || raw === null) && primary) {
      // IndexedDB can fail on one launch and the game then used localStorage; take that copy over.
      const older = await fallback.get(key);
      if (older !== undefined && older !== null) {
        log('save', `${key} found in localStorage, adopting`);
        raw = older;
      }
    }
    if (raw === undefined || raw === null) return empty();
    const decoded = decodeBlob(raw);
    if (decoded.ok) {
      const accepted = accept(decoded.value);
      if (accepted !== null) return accepted;
    }
    logError('save', `${key} could not be read`, { reason: decoded.ok ? 'shape' : decoded.reason });
    await active.set(`${key}.corrupt`, raw);
    const prevRaw = await active.get(`${key}.prev`);
    if (prevRaw !== undefined && prevRaw !== null) {
      const prev = decodeBlob(prevRaw);
      if (prev.ok) {
        const accepted = accept(prev.value);
        if (accepted !== null) {
          logWarn('save', `${key} restored from the last good copy`);
          return accepted;
        }
      }
    }
    if (decoded.ok && rescue) {
      const kept = rescue(decoded.value);
      if (kept !== null) {
        logWarn('save', `${key} partly read, valid parts kept`);
        return kept;
      }
    }
    logError('save', `${key} replaced by defaults (the unreadable copy is kept as ${key}.corrupt)`);
    return empty();
  }

  async function loadKey(key: string): Promise<SaveData> {
    return readGood<SaveData>(
      key,
      (value) => {
        const read = readSave(value);
        return read.corrupt ? null : read.save;
      },
      () => readSave(undefined).save,
      (value) => salvageSave(value),
    );
  }

  async function loadProfiles(): Promise<Profiles> {
    return readGood<Profiles>(
      PROFILES_KEY,
      (value) => (typeof value === 'object' && value !== null && !Array.isArray(value) ? profilesFrom(value) : null),
      defaultProfiles,
    );
  }

  function currentKey(): string {
    return saveKeyFor(profiles.current);
  }

  function release(): void {
    const waiting = held;
    held = null;
    if (!waiting) return;
    if (state !== 'ok') return;
    const key = waiting.key ?? currentKey();
    if (key === currentKey()) store.save(waiting.data, waiting.why);
    else void enqueue(() => writeBlob(key, waiting.data, `${key} (${waiting.why}, held)`));
  }

  const store = {
    /** Load the player list, then the current player's save. */
    async load(): Promise<SaveData> {
      state = 'loading';
      try {
        profiles = await loadProfiles();
        const save = await loadKey(currentKey());
        state = 'ok';
        everLoaded = true;
        log('save', 'loaded', { player: profiles.current, players: profiles.players.length });
        release();
        return save;
      } catch (error) {
        state = 'failed';
        held = null;
        logError('save', 'load failed, saving is switched off so nothing is overwritten', { error: String(error) });
        throw error;
      }
    },

    /** The players and who is current (valid after load). */
    profiles(): Profiles {
      return profiles;
    },

    /** Write the current player's save (at most once a second; the last one wins). `why` names what changed. */
    save(data: SaveData, why = 'change'): void {
      if (state === 'loading') {
        held = { key: everLoaded ? currentKey() : null, data, why };
        return;
      }
      if (state === 'failed') {
        logWarn('save', `not saved (${why}): the save could not be loaded`);
        return;
      }
      latest = { key: currentKey(), data, why };
      const wait = 1000 - (clock.now() - writtenAt);
      if (wait <= 0) {
        writeNow();
        return;
      }
      if (queued) return;
      queued = true;
      clock.later(() => writeNow(), wait);
    },

    /** Write what is waiting right now (the page is hiding, or an update is about to reload). */
    flush(): Promise<void> {
      writeNow();
      return pending;
    },

    /** Finish the pending write, make another player current, remember that, and load their save. */
    async switchTo(id: string): Promise<SaveData> {
      writeNow();
      await pending;
      const before = profiles;
      const next = switchPlayer(profiles, id);
      // Read the new player first: if that fails nothing has changed.
      state = 'loading';
      let save: SaveData;
      try {
        save = await loadKey(saveKeyFor(next.current));
      } catch (error) {
        state = 'ok';
        release();
        throw error;
      }
      // A save() made during the switch belongs to the player who was playing: release() sends it there.
      profiles = next;
      await enqueue(() => writeBlob(PROFILES_KEY, profiles, 'players'));
      state = 'ok';
      release();
      log('save', 'switched player', { from: before.current, to: profiles.current });
      return save;
    },

    /** Add the next player (up to 4). The current player does not change. */
    async addPlayer(): Promise<Profiles> {
      profiles = addPlayer(profiles);
      await enqueue(() => writeBlob(PROFILES_KEY, profiles, 'players'));
      log('save', 'added player', { players: profiles.players.length });
      return profiles;
    },

    /** Everything, for a backup file: the players and each player's save, as one encoded string. */
    async exportAll(date: string): Promise<string> {
      await store.flush();
      const saves: Record<string, SaveData> = {};
      for (const player of profiles.players) saves[player.id] = await loadKey(saveKeyFor(player.id));
      return buildBackup(profiles, saves, date);
    },

    /** Replace every save from a checked backup. The old blobs are kept as '.prev'. Returns the current player's save. */
    async restoreAll(backup: Backup): Promise<SaveData> {
      latest = null;
      queued = false;
      held = null;
      await pending;
      for (const [id, save] of Object.entries(backup.saves)) {
        const key = saveKeyFor(id);
        prevAt.delete(key);
        await enqueue(() => writeBlob(key, save, `${key} (restore)`));
      }
      profiles = backup.profiles;
      prevAt.delete(PROFILES_KEY);
      await enqueue(() => writeBlob(PROFILES_KEY, profiles, 'players (restore)'));
      state = 'ok';
      log('save', 'restored from backup', { players: profiles.players.length });
      return backup.saves[profiles.current] ?? (await loadKey(currentKey()));
    },

    /** Resolves when the last write has finished. */
    idle(): Promise<void> {
      return pending;
    },
  };
  return store;
}

export type SaveStore = ReturnType<typeof createSaveStore>;
