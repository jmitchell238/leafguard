import type { DamageType, TargetMode } from '../../data/schema';
import type { SpatialHash } from '../spatialHash';
import { MOD_SNEAKY } from '../pools';
import { currentRbe } from '../stats';
import type { World } from '../world';

function maxRadius(world: World): number {
  let radius = 0;
  for (const enemy of world.enemyList) {
    if (enemy.radius > radius) radius = enemy.radius;
  }
  return radius;
}

/**
 * Index of the gloop this friend would throw at, or -1.
 * The hash may include extras; range, sneaky, and immunity are checked exactly.
 */
export function pickTarget(
  world: World,
  x: number,
  y: number,
  range: number,
  mode: TargetMode,
  damageType: DamageType,
  seesSneaky: boolean,
  hash: SpatialHash,
  scratch: number[],
): number {
  hash.queryCircle(x, y, range + maxRadius(world), scratch);
  let best = -1;
  let bestPath = 0;
  let bestClose = 0;
  let bestRbe = 0;
  for (const index of scratch) {
    const pool = world.enemies;
    if (pool.alive[index] !== 1 || pool.hidden[index] === 1) continue;
    const def = world.enemyList[pool.type[index]!]!;
    const sneaky = (pool.mods[index]! & MOD_SNEAKY) !== 0;
    if (sneaky && !seesSneaky) continue;
    if (def.immune.includes(damageType)) continue;
    const dx = pool.x[index]! - x;
    const dy = pool.y[index]! - y;
    const center = Math.hypot(dx, dy);
    if (center - def.radius > range) continue;
    const pathDistance = pool.distance[index]!;
    if (best < 0) {
      best = index;
      bestPath = pathDistance;
      bestClose = center;
      bestRbe = currentRbe(def, pool.mods[index]!, pool.hp[index]!, world.blimpHpMult, world.enemiesById);
      continue;
    }
    if (mode === 'first' && pathDistance > bestPath) {
      best = index;
      bestPath = pathDistance;
    } else if (mode === 'last' && pathDistance < bestPath) {
      best = index;
      bestPath = pathDistance;
    } else if (mode === 'close' && (center < bestClose || (center === bestClose && pathDistance > bestPath))) {
      best = index;
      bestPath = pathDistance;
      bestClose = center;
    } else if (mode === 'strong') {
      const rbe = currentRbe(def, pool.mods[index]!, pool.hp[index]!, world.blimpHpMult, world.enemiesById);
      if (rbe > bestRbe || (rbe === bestRbe && pathDistance > bestPath)) {
        best = index;
        bestPath = pathDistance;
        bestRbe = rbe;
      }
    }
  }
  return best;
}
