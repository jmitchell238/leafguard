import { powerupsData } from '../data/powerups';

/** Counts by power-up id, saved on the device. */
export type Backpack = Record<string, number>;

/** What a new save, or an older save with no backpack, starts with: startCount of each. */
export function defaultPowerups(): Backpack {
  return Object.fromEntries(powerupsData.items.map((item) => [item.id, powerupsData.startCount]));
}

/** Every power-up at the cap (the debug menu's Fill backpack). */
export function fullPowerups(): Backpack {
  return Object.fromEntries(powerupsData.items.map((item) => [item.id, powerupsData.cap]));
}

/** Read a stored backpack: whole numbers clamped to 0..cap; a missing or broken entry gets startCount. */
export function powerupsFrom(raw: unknown): Backpack {
  const base = defaultPowerups();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return base;
  const stored = raw as Record<string, unknown>;
  for (const item of powerupsData.items) {
    const value = stored[item.id];
    if (typeof value === 'number' && Number.isFinite(value)) {
      base[item.id] = Math.max(0, Math.min(powerupsData.cap, Math.floor(value)));
    }
  }
  return base;
}
