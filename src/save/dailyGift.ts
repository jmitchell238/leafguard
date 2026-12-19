import { powerupsData } from '../data/powerups';
import type { Backpack } from './powerups';

/** The daily gift, saved on the device. Dates are local 'YYYY-MM-DD' strings handed in by the caller. */
export interface GiftState {
  /** The date of the last claim, or null when none yet. */
  lastClaimDate: string | null;
}

export function defaultGift(): GiftState {
  return { lastClaimDate: null };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Read a stored gift: anything broken means no gift claimed yet. An old `streakDay` is ignored. */
export function giftFrom(raw: unknown): GiftState {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return defaultGift();
  const stored = raw as Record<string, unknown>;
  const date = typeof stored.lastClaimDate === 'string' && DATE.test(stored.lastClaimDate) ? stored.lastClaimDate : null;
  return { lastClaimDate: date };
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

/** FNV-1a (32 bit) of a string's UTF-16 units, as a number. */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let n = 0; n < text.length; n++) {
    hash ^= text.charCodeAt(n);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash;
}

/**
 * The power-up for a date and a player: the same every time it is asked (no random numbers), so
 * reopening the app cannot reroll. Every power-up in data/powerups.json can be picked.
 */
export function giftItemFor(today: string, playerId: string): string {
  const ids = powerupsData.items.map((item) => item.id);
  return ids[fnv1a(`${today}|${playerId}`) % ids.length]!;
}

export interface GiftClaim {
  state: GiftState;
  /** The power-up ids won: always exactly one. */
  won: string[];
  backpack: Backpack;
}

/** Claim today's gift (one item). Returns null when it is not ready. The backpack has no limit. */
export function claimGift(state: GiftState, today: string, backpack: Backpack, playerId = 'p1'): GiftClaim | null {
  if (!giftReady(state, today)) return null;
  const id = giftItemFor(today, playerId);
  return { state: { lastClaimDate: today }, won: [id], backpack: { ...backpack, [id]: (backpack[id] ?? 0) + 1 } };
}

/** The debug menu's "Gift ready now": forget today's claim (the last claim is set to the day before today). */
export function giftReadyNow(state: GiftState, today: string): GiftState {
  return { lastClaimDate: state.lastClaimDate === null ? null : dayBefore(today) };
}
