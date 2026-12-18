export interface Tiered {
  tiers: readonly [number, number, number];
}

/**
 * True when this path may gain `tier`.
 * The next buy is always the current tier plus one. Every path may reach tier 3,
 * in any order, so a skipped tier or a fourth tier is the only thing refused.
 */
export function canBuyUpgrade(tower: Tiered, path: 0 | 1 | 2, tier = tower.tiers[path] + 1): boolean {
  return tier === tower.tiers[path] + 1 && tier >= 1 && tier <= 3;
}

/** The highest tiers a friend may own: every path at tier 3. */
export function maxedTiers(_def?: unknown): [number, number, number] {
  return [3, 3, 3];
}
