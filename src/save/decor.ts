import { decorationsData, type DecorArea, type DecorDef } from '../data/decorations';
import { dateOfDailyId } from '../sim/dailyMap';
import { starTotal } from './starTotal';
import type { SaveData } from './types';

export interface DecorSpot {
  x: number;
  y: number;
}

/** What a player has done with the treehouse. Saved per player (inside their save). */
export interface DecorState {
  /** Decoration ids bought, in the order bought. */
  owned: string[];
  /** Where each placed decoration sits (title world units). Only owned ones; the rest are on the shelf. */
  placed: Record<string, DecorSpot>;
  /** Stars spent on decorations. Never touches the star record. */
  spent: number;
  /** Stars given by the Debug menu. */
  bonus: number;
}

export function defaultDecor(): DecorState {
  return { owned: [], placed: {}, spent: 0, bonus: 0 };
}

type DecorSource = Pick<SaveData, 'best' | 'stickers' | 'decor'>;

const defOf = (id: string, defs: readonly DecorDef[]): DecorDef | undefined => defs.find((def) => def.id === id);

/** Keep a spot inside the allowed area. */
export function clampSpot(x: number, y: number, area: DecorArea = decorationsData.area): DecorSpot {
  const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, Number.isFinite(value) ? value : low));
  return { x: clamp(x, area.left, area.right), y: clamp(y, area.top, area.bottom) };
}

/** Read a stored decor state. Unknown ids, repeats and bad numbers are dropped; spots are clamped. */
export function decorFrom(raw: unknown, defs: readonly DecorDef[] = decorationsData.decorations, area: DecorArea = decorationsData.area): DecorState {
  const state = defaultDecor();
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return state;
  const source = raw as Record<string, unknown>;
  if (Array.isArray(source.owned)) {
    for (const id of source.owned) {
      if (typeof id === 'string' && defOf(id, defs) && !state.owned.includes(id)) state.owned.push(id);
    }
  }
  const placed = typeof source.placed === 'object' && source.placed !== null && !Array.isArray(source.placed) ? (source.placed as Record<string, unknown>) : {};
  for (const id of state.owned) {
    const at = placed[id];
    if (typeof at !== 'object' || at === null) continue;
    const { x, y } = at as Record<string, unknown>;
    if (typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)) state.placed[id] = clampSpot(x, y, area);
  }
  const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);
  state.spent = count(source.spent);
  state.bonus = count(source.bonus);
  return state;
}

/** Stars earned for decorating: every performance star on every map, plus 1 for each Daily Surprise sticker. */
export function starsEarned(save: Pick<SaveData, 'best' | 'stickers'>): number {
  const daily = Object.keys(save.stickers ?? {}).filter((id) => dateOfDailyId(id) !== null).length;
  return starTotal(save.best) + daily;
}

/** Stars the player can spend now: earned plus gifted, minus spent. Never below 0. */
export function wallet(save: DecorSource): number {
  const decor = save.decor ?? defaultDecor();
  return Math.max(0, starsEarned(save) + decor.bonus - decor.spent);
}

export function owns(save: Pick<SaveData, 'decor'>, id: string): boolean {
  return (save.decor ?? defaultDecor()).owned.includes(id);
}

export function isPlaced(save: Pick<SaveData, 'decor'>, id: string): boolean {
  return (save.decor ?? defaultDecor()).placed[id] !== undefined;
}

/** A known decoration not yet owned that the wallet covers. */
export function canBuy(save: DecorSource, id: string, defs: readonly DecorDef[] = decorationsData.decorations): boolean {
  const def = defOf(id, defs);
  return def !== undefined && !owns(save, id) && wallet(save) >= def.price;
}

/** Buy it: the price leaves the wallet, it becomes owned and appears at its default spot. Returns the same save when it cannot be bought. */
export function buy<T extends DecorSource>(save: T, id: string, defs: readonly DecorDef[] = decorationsData.decorations, area: DecorArea = decorationsData.area): T {
  if (!canBuy(save, id, defs)) return save;
  const def = defOf(id, defs)!;
  const decor = save.decor ?? defaultDecor();
  const at = clampSpot(def.defaultSpot.x, def.defaultSpot.y, area);
  return { ...save, decor: { ...decor, owned: [...decor.owned, id], placed: { ...decor.placed, [id]: at }, spent: decor.spent + def.price } };
}

/** Put an owned decoration at (x, y), kept inside the allowed area. Works for moving one and for putting a shelf one out. */
export function place<T extends Pick<SaveData, 'decor'>>(save: T, id: string, x: number, y: number, area: DecorArea = decorationsData.area): T {
  if (!owns(save, id)) return save;
  const decor = save.decor ?? defaultDecor();
  return { ...save, decor: { ...decor, placed: { ...decor.placed, [id]: clampSpot(x, y, area) } } };
}

/** Put it back on the shelf. It stays owned. */
export function putAway<T extends Pick<SaveData, 'decor'>>(save: T, id: string): T {
  const decor = save.decor ?? defaultDecor();
  if (decor.placed[id] === undefined) return save;
  const { [id]: _gone, ...rest } = decor.placed;
  return { ...save, decor: { ...decor, placed: rest } };
}

/** Debug: add stars to the wallet only. */
export function giveStars<T extends Pick<SaveData, 'decor'>>(save: T, count: number): T {
  const decor = save.decor ?? defaultDecor();
  return { ...save, decor: { ...decor, bonus: decor.bonus + Math.max(0, Math.floor(count)) } };
}

/** Ids placed on the title, in shelf order, for one layer. */
export function placedIn(save: Pick<SaveData, 'decor'>, layer: DecorDef['layer'], defs: readonly DecorDef[] = decorationsData.decorations): DecorDef[] {
  const decor = save.decor ?? defaultDecor();
  return defs.filter((def) => def.layer === layer && decor.placed[def.id] !== undefined);
}
