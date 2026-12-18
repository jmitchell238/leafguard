import type { DifficultyDef } from '../../data/schema';
import { round5 } from '../stats';

/** What the player pays for a friend. Normal is the base cost. Easy is 0.85, rounded to the nearest 5. */
export function priceOf(base: number, difficulty: Pick<DifficultyDef, 'priceMult'>): number {
  return round5(base * difficulty.priceMult);
}

/** What the player pays for one upgrade: base cost times upgradeMult, rounded to the nearest 5, at least 5. */
export function upgradePriceOf(base: number, difficulty: Pick<DifficultyDef, 'upgradeMult'>): number {
  return Math.max(5, round5(base * difficulty.upgradeMult));
}
