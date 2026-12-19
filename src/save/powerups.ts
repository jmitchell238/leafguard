import { powerupsData } from '../data/powerups';

/** Counts by power-up id, saved on the device. */
export type Backpack = Record<string, number>;

/** What a new save, or an older save with no backpack, starts with: startCount of each. */
export function defaultPowerups(): Backpack {
  return Object.fromEntries(powerupsData.items.map((item) => [item.id, powerupsData.startCount]));
}

/** The debug menu's Fill backpack: `add` more of every power-up (there is no limit). */
export function fillPowerups(have: Backpack, add = 5): Backpack {
  return Object.fromEntries(powerupsData.items.map((item) => [item.id, (have[item.id] ?? 0) + add]));
}

/** Read a stored backpack: whole numbers, 0 or more (no upper limit); a missing or broken entry gets startCount. */
export function powerupsFrom(raw: unknown): Backpack {
  const base = defaultPowerups();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return base;
  const stored = raw as Record<string, unknown>;
  for (const item of powerupsData.items) {
    const value = stored[item.id];
    if (typeof value === 'number' && Number.isFinite(value)) {
      base[item.id] = Math.max(0, Math.floor(value));
    }
  }
  return base;
}
