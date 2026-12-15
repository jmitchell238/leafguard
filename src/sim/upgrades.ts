export interface Tiered {
  tiers: readonly [number, number, number];
}

/**
 * True when this path may gain `tier`.
 * The next buy is always the current tier plus one. A third path, a second
 * tier-3 path, or a skipped tier is not allowed.
 */
export function canBuyUpgrade(tower: Tiered, path: 0 | 1 | 2, tier = tower.tiers[path] + 1): boolean {
  const current = tower.tiers[path];
  if (tier !== current + 1 || tier < 1 || tier > 3) return false;
  const others = [0, 1, 2].filter((index) => index !== path);
  const openPaths = others.filter((index) => tower.tiers[index] !== 0).length + (current > 0 ? 1 : 0);
  if (current === 0 && openPaths >= 2) return false;
  if (tier === 3 && others.some((index) => tower.tiers[index] === 3)) return false;
  return true;
}
