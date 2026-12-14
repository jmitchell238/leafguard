import { layerHp } from '../stats';
import { MOD_BOUNCY } from '../pools';
import type { World } from '../world';

const REGROW_SECONDS = 3;

export function regrowEnemies(world: World, dt: number): void {
  const pool = world.enemies;
  for (const index of pool.aliveIndices) {
    if ((pool.mods[index]! & MOD_BOUNCY) === 0) continue;
    if (pool.regrowTimer[index]! < 0) continue;
    pool.regrowTimer[index] = pool.regrowTimer[index]! - dt;
    if (pool.regrowTimer[index]! > 1e-3) continue;
    const def = world.enemyList[pool.type[index]!]!;
    if (pool.type[index] === pool.regrowCap[index] || def.regrowInto === null) {
      pool.regrowTimer[index] = -1;
      continue;
    }
    const nextIndex = world.enemyIndexById.get(def.regrowInto);
    const next = nextIndex === undefined ? undefined : world.enemyList[nextIndex];
    if (nextIndex === undefined || !next) {
      pool.regrowTimer[index] = -1;
      continue;
    }
    pool.type[index] = nextIndex;
    pool.hp[index] = layerHp(next, pool.mods[index]!, world.blimpHpMult);
    if (nextIndex === pool.regrowCap[index]) pool.regrowTimer[index] = -1;
    else pool.regrowTimer[index] = REGROW_SECONDS;
  }
}

export { REGROW_SECONDS };
