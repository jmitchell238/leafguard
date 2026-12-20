import type { SimDebug } from '../sim/world';

/** The parent's test switches. Memory only (they last until the page closes), never in the save or on the device. */
export interface DebugSettings {
  unlockAllMaps: boolean;
  infiniteSeeds: boolean;
  friendsMaxed: boolean;
  cantLose: boolean;
  bossesOnly: boolean;
  extraSpeed: boolean;
}

/** Where older builds kept the switches; cleared on load. */
export const DEBUG_KEY = 'leafguard-debug';
/** How much faster the game runs with Extra speed on, on top of the normal speed buttons. */
export const EXTRA_SPEED = 3;

export type DebugOption = keyof DebugSettings;
export const DEBUG_OPTIONS: readonly DebugOption[] = [
  'unlockAllMaps',
  'infiniteSeeds',
  'friendsMaxed',
  'cantLose',
  'bossesOnly',
  'extraSpeed',
];

export interface TextStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function defaultDebug(): DebugSettings {
  return { unlockAllMaps: false, infiniteSeeds: false, friendsMaxed: false, cantLose: false, bossesOnly: false, extraSpeed: false };
}

export function anyDebug(settings: DebugSettings): boolean {
  return DEBUG_OPTIONS.some((key) => settings[key]);
}

/** The switches that change how a run plays and so keep it out of the real save. */
export function changesRun(settings: DebugSettings): boolean {
  return settings.infiniteSeeds || settings.friendsMaxed || settings.cantLose || settings.bossesOnly;
}

/** The part the sim understands, as plain data. */
export function simDebugOf(settings: DebugSettings): SimDebug {
  return {
    infiniteSeeds: settings.infiniteSeeds,
    friendsMaxed: settings.friendsMaxed,
    cantLose: settings.cantLose,
    bossesOnly: settings.bossesOnly,
  };
}

/** Map ids that count as open: all of them when Unlock all maps is on, otherwise the earned ones. */
export function openMaps(earned: ReadonlySet<string>, allIds: readonly string[], settings: DebugSettings): Set<string> {
  return settings.unlockAllMaps ? new Set(allIds) : new Set(earned);
}

function browserStorage(): TextStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

let current: DebugSettings | null = null;

/**
 * The live switches for this page. They are kept in memory only, so closing the page turns them all off:
 * a test switch left on must never silently stop a child's stickers and stars. A value an older build
 * stored on the device is removed the first time this runs.
 */
export function debugNow(): DebugSettings {
  if (current === null) {
    current = defaultDebug();
    try {
      browserStorage()?.removeItem(DEBUG_KEY);
    } catch {
      // Storage may be blocked; there is nothing to clear then.
    }
  }
  return current;
}

export function setDebug(settings: DebugSettings): void {
  debugNow();
  current = { ...settings };
}
