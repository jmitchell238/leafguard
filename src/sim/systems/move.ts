import { currentRbe } from '../stats';
import type { World } from '../world';

export function moveEnemies(world: World, dt: number): void {
  if (world.phase === 'defeat' || world.phase === 'victory') return;
  const pool = world.enemies;
  const leaving: number[] = [];
  for (const index of pool.aliveIndices) {
    const def = world.enemyList[pool.type[index]!]!;
    let factor = pool.slowFactor[index]!;
    if (world.time + 1e-3 >= pool.slowUntil[index]!) factor = 1;
    const speed = def.speed * world.speedMult * factor;
    const distance = pool.distance[index]! + speed * dt;
    if (distance >= world.path.length) {
      leaving.push(index);
      continue;
    }
    const point = world.path.pointAt(distance);
    pool.distance[index] = distance;
    pool.x[index] = point[0];
    pool.y[index] = point[1];
    if (factor === 1) pool.slowFactor[index] = 1;
  }
  for (const index of leaving) leak(world, index);
}

function leak(world: World, index: number): void {
  const pool = world.enemies;
  if (pool.alive[index] !== 1) return;
  const def = world.enemyList[pool.type[index]!]!;
  const hearts = currentRbe(def, pool.mods[index]!, pool.hp[index]!, world.blimpHpMult, world.enemiesById);
  world.hearts = Math.max(0, world.hearts - hearts);
  world.events.push({
    type: 'enemyLeaked',
    uid: pool.uid[index]!,
    enemyId: def.id,
    hearts,
  });
  pool.free(index);
  if (world.hearts <= 0 && world.phase === 'running') {
    world.phase = 'defeat';
    world.events.push({ type: 'defeat' });
  }
}
