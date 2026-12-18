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

/**
 * The highest tiers a friend may legally own: the most tiers in all, and among those the most seeds spent.
 * Each combination is checked by buying it one tier at a time, so the mixing rule is the real one.
 */
export function maxedTiers(
  def: { upgrades: readonly { path: 0 | 1 | 2; tier: 1 | 2 | 3; cost: number }[] },
): [number, number, number] {
  const cost = (path: number, tier: number): number =>
    def.upgrades.find((entry) => entry.path === path && entry.tier === tier)?.cost ?? 0;
  let best: [number, number, number] = [0, 0, 0];
  let bestTotal = -1;
  let bestSpent = -1;
  for (let a = 0; a <= 3; a++) {
    for (let b = 0; b <= 3; b++) {
      for (let c = 0; c <= 3; c++) {
        const goal = [a, b, c];
        const owned: [number, number, number] = [0, 0, 0];
        let legal = true;
        let spent = 0;
        for (const path of [0, 1, 2] as const) {
          for (let tier = 1; tier <= goal[path]!; tier++) {
            if (!canBuyUpgrade({ tiers: owned }, path, tier)) legal = false;
            owned[path] = tier;
            spent += cost(path, tier);
          }
        }
        const total = a + b + c;
        if (legal && (total > bestTotal || (total === bestTotal && spent > bestSpent))) {
          best = [a, b, c];
          bestTotal = total;
          bestSpent = spent;
        }
      }
    }
  }
  return best;
}
