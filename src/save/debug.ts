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

/** Stored switches, keeping only known ones that are true. Anything else reads as off. */
export function parseDebug(raw: string | null): DebugSettings {
  const settings = defaultDebug();
  if (!raw) return settings;
  try {
    const stored = JSON.parse(raw) as Record<string, unknown>;
    for (const key of DEBUG_OPTIONS) settings[key] = stored[key] === true;
  } catch {
    // A broken value reads as all off.
  }
  return settings;
}

/**
 * The live switches. They are kept on the device, so they stay on across page loads and updates.
 * Stickers and stars still count with them on, so a switch left on never hides a child's progress.
 */
export function debugNow(): DebugSettings {
  if (current === null) {
    let raw: string | null = null;
    try {
      raw = browserStorage()?.getItem(DEBUG_KEY) ?? null;
    } catch {
      raw = null;
    }
    current = parseDebug(raw);
  }
  return current;
}

export function setDebug(settings: DebugSettings): void {
  current = { ...settings };
  try {
    browserStorage()?.setItem(DEBUG_KEY, JSON.stringify(current));
  } catch {
    // Storage may be full or blocked; the switches then last until the page closes.
  }
}
