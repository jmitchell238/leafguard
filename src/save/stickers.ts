import { stickersData, type StickerDef, type StickerPage } from '../data/stickers';
import { dateOfDailyId } from '../sim/dailyMap';

/** Sticker id -> the date it was earned ('YYYY-MM-DD'). Saved per player. */
export type StickerBook = Record<string, string>;

/** Something that happened that a sticker may be waiting for. */
export type StickerFact =
  | { type: 'popped'; enemyId: string }
  | { type: 'boss'; enemyId: string }
  | { type: 'win'; mapId: string; stars: 1 | 2 | 3 }
  | { type: 'placed'; towerId: string }
  | { type: 'tier3'; towerId: string }
  | { type: 'used'; powerupId: string };

/** The few things an event list needs to know about the running game. */
export interface EventContext {
  isBoss(enemyId: string): boolean;
  /** The friend's id for a tower uid, or undefined when it is gone. */
  towerIdOf(towerUid: number): string | undefined;
}

/** The slice of the sim's events this file reads (so it stays free of the sim). */
export type StickerEvent =
  | { type: 'enemyPopped'; enemyId: string }
  | { type: 'towerPlaced'; towerUid: number }
  | { type: 'towerUpgraded'; towerUid: number; tier: number }
  | { type: 'powerupUsed'; powerupId: string }
  | { type: string };

/** Turn this frame's events into facts. Pops of a boss are boss facts, not gloop facts. */
export function factsFromEvents(events: readonly StickerEvent[], context: EventContext): StickerFact[] {
  const facts: StickerFact[] = [];
  for (const event of events) {
    if (event.type === 'enemyPopped') {
      const { enemyId } = event as { enemyId: string };
      facts.push(context.isBoss(enemyId) ? { type: 'boss', enemyId } : { type: 'popped', enemyId });
    } else if (event.type === 'towerPlaced') {
      const towerId = context.towerIdOf((event as { towerUid: number }).towerUid);
      if (towerId) facts.push({ type: 'placed', towerId });
    } else if (event.type === 'towerUpgraded') {
      const { towerUid, tier } = event as { towerUid: number; tier: number };
      const towerId = context.towerIdOf(towerUid);
      if (towerId && tier >= 3) facts.push({ type: 'tier3', towerId });
    } else if (event.type === 'powerupUsed') {
      facts.push({ type: 'used', powerupId: (event as { powerupId: string }).powerupId });
    }
  }
  return facts;
}

/** The facts of a win: the map, and (with 3 stars) the gold ring. */
export function winFacts(mapId: string, stars: 1 | 2 | 3): StickerFact[] {
  return [{ type: 'win', mapId, stars }];
}

/** Does this fact earn this sticker? */
export function matches(def: StickerDef, fact: StickerFact): boolean {
  const rule = def.rule;
  switch (rule.kind) {
    case 'popped':
      return fact.type === 'popped' && fact.enemyId === rule.enemy;
    case 'boss':
      return fact.type === 'boss' && fact.enemyId === rule.enemy;
    case 'win':
      return fact.type === 'win' && fact.mapId === rule.map;
    case 'threeStars':
      return fact.type === 'win' && fact.mapId === rule.map && fact.stars === 3;
    case 'placed':
      return fact.type === 'placed' && fact.towerId === rule.tower;
    case 'tier3':
      return fact.type === 'tier3' && fact.towerId === rule.tower;
    case 'used':
      return fact.type === 'used' && fact.powerupId === rule.powerup;
  }
}

export interface Earned {
  book: StickerBook;
  /** Stickers earned just now, in sticker-list order, never repeated. */
  fresh: StickerDef[];
}

/** Which stickers are newly earned by these facts. The date is passed in. Stickers already in the book are never earned twice. */
export function earnStickers(book: StickerBook, facts: readonly StickerFact[], date: string, defs: readonly StickerDef[] = stickersData.stickers): Earned {
  if (facts.length === 0) return { book, fresh: [] };
  const next: StickerBook = { ...book };
  const fresh: StickerDef[] = [];
  for (const def of defs) {
    if (next[def.id] !== undefined) continue;
    if (facts.some((fact) => matches(def, fact))) {
      next[def.id] = date;
      fresh.push(def);
    }
  }
  return fresh.length === 0 ? { book, fresh } : { book: next, fresh };
}

/** Read a stored book: only known sticker ids with a text date. Anything else is dropped. */
export function stickersFrom(raw: unknown, defs: readonly StickerDef[] = stickersData.stickers): StickerBook {
  const book: StickerBook = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return book;
  const stored = raw as Record<string, unknown>;
  for (const def of defs) {
    const value = stored[def.id];
    if (typeof value === 'string' && value !== '') book[def.id] = value;
  }
  // Surprise stickers ('daily-YYYY-MM-DD') are made day by day, so any well-formed one is kept.
  for (const [id, value] of Object.entries(stored)) {
    if (dateOfDailyId(id) !== null && typeof value === 'string' && value !== '') book[id] = value;
  }
  return book;
}

/** Debug: every sticker earned. Dates already there are kept. */
export function allStickers(book: StickerBook, date: string, defs: readonly StickerDef[] = stickersData.stickers): StickerBook {
  return Object.fromEntries(defs.map((def) => [def.id, book[def.id] ?? date]));
}

export function onPage(page: StickerPage, defs: readonly StickerDef[] = stickersData.stickers): StickerDef[] {
  return defs.filter((def) => def.page === page);
}

export function countEarned(book: StickerBook, defs: readonly StickerDef[] = stickersData.stickers): { earned: number; total: number } {
  return { earned: defs.filter((def) => book[def.id] !== undefined).length, total: defs.length };
}

/** Gold ring: 3 stars on a map, or a friend with a tier-3 upgrade. */
export function isGold(def: StickerDef): boolean {
  return def.rule.kind === 'threeStars' || def.rule.kind === 'tier3';
}

/** A small tilt in degrees (-6 to 6) that is always the same for the same id. */
export function tiltFor(id: string): number {
  let hash = 2166136261;
  for (let n = 0; n < id.length; n++) {
    hash ^= id.charCodeAt(n);
    hash = Math.imul(hash, 16777619);
  }
  const unit = (hash >>> 0) / 0xffffffff;
  return Math.round((unit * 12 - 6) * 10) / 10;
}
