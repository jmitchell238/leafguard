import { dailyGiftData } from '../data/dailyGift';
import { powerupsData } from '../data/powerups';
import type { Backpack } from './powerups';

/** The daily gift, saved on the device. Dates are local 'YYYY-MM-DD' strings handed in by the caller. */
export interface GiftState {
  /** The date of the last claim, or null when none yet. */
  lastClaimDate: string | null;
  /** The day (1..7) of the last claim. */
  streakDay: number;
}

export const GIFT_DAYS = dailyGiftData.days.length;

export function defaultGift(): GiftState {
  return { lastClaimDate: null, streakDay: 1 };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Read a stored gift: anything broken means no gift claimed yet. */
export function giftFrom(raw: unknown): GiftState {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return defaultGift();
  const stored = raw as Record<string, unknown>;
  const date = typeof stored.lastClaimDate === 'string' && DATE.test(stored.lastClaimDate) ? stored.lastClaimDate : null;
  const day = stored.streakDay;
  const valid = typeof day === 'number' && Number.isInteger(day) && day >= 1 && day <= GIFT_DAYS;
  return { lastClaimDate: date, streakDay: valid ? day : 1 };
}

/** The calendar day before a 'YYYY-MM-DD' date (month and year borders included). */
export function dayBefore(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/**
 * Ready when nothing was ever claimed, or today is later than the last claim. A clock set back to
 * an earlier date than the last claim gets nothing until the date passes it again.
 */
export function giftReady(state: GiftState, today: string): boolean {
  return state.lastClaimDate === null || today > state.lastClaimDate;
}

/** The day (1..7) a claim made today would be: next after a claim yesterday, otherwise 1. */
export function giftDayFor(state: GiftState, today: string): number {
  if (state.lastClaimDate !== null && state.lastClaimDate === dayBefore(today)) {
    return state.streakDay >= GIFT_DAYS ? 1 : state.streakDay + 1;
  }
  return 1;
}

export interface GiftClaim {
  state: GiftState;
  /** Which day of the seven this was (1..7). */
  day: number;
  /** The power-up ids won, one entry per item. */
  won: string[];
  backpack: Backpack;
}

/** Claim today's gift. Returns null when it is not ready. The backpack keeps its cap; extra is lost. */
export function claimGift(state: GiftState, today: string, backpack: Backpack): GiftClaim | null {
  if (!giftReady(state, today)) return null;
  const day = giftDayFor(state, today);
  const won: string[] = [];
  const next: Backpack = { ...backpack };
  for (const reward of dailyGiftData.days[day - 1]!.rewards) {
    for (let n = 0; n < reward.count; n++) {
      won.push(reward.id);
      next[reward.id] = Math.min(powerupsData.cap, (next[reward.id] ?? 0) + 1);
    }
  }
  return { state: { lastClaimDate: today, streakDay: day }, day, won, backpack: next };
}

/**
 * The debug menu's "Gift ready now": forget today's claim but keep the streak going, so repeated
 * presses walk through the seven days (the last claim is set to the day before today).
 */
export function giftReadyNow(state: GiftState, today: string): GiftState {
  return { lastClaimDate: state.lastClaimDate === null ? null : dayBefore(today), streakDay: state.streakDay };
}
