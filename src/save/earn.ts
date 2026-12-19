import { powerupsData } from '../data/powerups';
import { pickReward } from '../sim/earn';
import type { Backpack } from './powerups';

export interface WinAward {
  /** The backpack after the award. */
  backpack: Backpack;
  /** The power-up ids added, one entry per item, in order. */
  won: string[];
}

/**
 * What a won map earns: mapWin random power-ups, plus newBest more when this win beat the best stars.
 * There is no limit on how many can be held. `rng` is injected.
 */
export function awardWin(backpack: Backpack, opts: { newBest: boolean }, rng: () => number): WinAward {
  const { items, earn } = powerupsData;
  const ids = items.map((item) => item.id);
  const next: Backpack = { ...backpack };
  const won: string[] = [];
  const count = earn.mapWin + (opts.newBest ? earn.newBest : 0);
  for (let n = 0; n < count; n++) {
    const id = pickReward(ids, rng);
    if (id === null) break;
    next[id] = (next[id] ?? 0) + 1;
    won.push(id);
  }
  return { backpack: next, won };
}
