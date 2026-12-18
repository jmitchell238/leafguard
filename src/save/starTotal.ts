import type { SaveData } from './types';

/** Every performance star ever won, added up over all maps (1 to 3 per map). Broken entries count as 0. */
export function starTotal(best: SaveData['best'] | undefined): number {
  if (!best) return 0;
  let total = 0;
  for (const value of Object.values(best)) {
    if (value === 1 || value === 2 || value === 3) total += value;
  }
  return total;
}
