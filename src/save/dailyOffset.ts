import { addDays } from '../platform/today';
import type { TextStorage } from './debug';

/** Debug only: how many days ahead the Daily Surprise preview is. Kept on the device under its own key, never in the save. */
export const DAILY_OFFSET_KEY = 'leafguard-daily-offset';
export const MAX_DAILY_OFFSET = 3650;

/** Read the offset. Anything missing, broken or out of range is 0 (today's map). */
export function loadDailyOffset(storage: TextStorage | null): number {
  if (!storage) return 0;
  try {
    const value = Number(storage.getItem(DAILY_OFFSET_KEY));
    return Number.isInteger(value) && value > 0 && value <= MAX_DAILY_OFFSET ? value : 0;
  } catch {
    return 0;
  }
}

export function saveDailyOffset(storage: TextStorage | null, offset: number): void {
  if (!storage) return;
  try {
    if (offset > 0) storage.setItem(DAILY_OFFSET_KEY, String(Math.min(MAX_DAILY_OFFSET, Math.floor(offset))));
    else storage.removeItem(DAILY_OFFSET_KEY);
  } catch {
    // Storage may be full or blocked; the preview then lasts until the page closes.
  }
}

/** The date whose map the Daily Surprise card shows: today, or a day in the future while previewing. */
export function dailyDateFor(today: string, offset: number): string {
  return addDays(today, offset);
}

function browserStorage(): TextStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

let current: number | null = null;

/** The live offset for this page. */
export function dailyOffsetNow(): number {
  current ??= loadDailyOffset(browserStorage());
  return current;
}

export function setDailyOffset(offset: number): void {
  current = Math.max(0, Math.min(MAX_DAILY_OFFSET, Math.floor(offset)));
  saveDailyOffset(browserStorage(), current);
}
