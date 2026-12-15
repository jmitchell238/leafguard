import type { DifficultyDef } from '../../data/schema';
import { round5 } from '../stats';

/** What the player pays. Normal is the base cost. Easy is 0.85, rounded to the nearest 5. */
export function priceOf(base: number, difficulty: Pick<DifficultyDef, 'priceMult'>): number {
  return round5(base * difficulty.priceMult);
}
