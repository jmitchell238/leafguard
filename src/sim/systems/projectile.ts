import { applyHit } from '../damage';
import type { ProjectilePool } from '../pools';
import type { Hit } from '../types';
import type { World } from '../world';

const scratch: number[] = [];
const moving: number[] = [];

function maxEnemyRadius(world: World): number {
  let radius = 0;
  for (const enemy of world.enemyList) {
    if (enemy.radius > radius) radius = enemy.radius;
  }
  return radius;
}

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function alreadyHit(pool: ProjectilePool, index: number, uid: number): boolean {
  const list = pool.hitUids[index]!;
  for (const seen of list) {
    if (seen === uid) return true;
  }
  return false;
}

function hitOf(pool: ProjectilePool, index: number): Hit {
  return {
    damage: pool.damage[index]!,
    damageType: pool.damageType[index] ?? 'poke',
    slowFactor: pool.slowFactor[index]!,
    slowDuration: pool.slowDuration[index]!,
    slowsBlimps: pool.slowsBlimps[index] === 1,
    blimpBonus: pool.blimpBonus[index]!,
    seesSneaky: pool.seesSneaky[index] === 1,
  };
}

function remember(pool: ProjectilePool, index: number, uid: number): void {
  pool.hitUids[index]!.push(uid);
}

/** Splash hits the nearest valid gloops, up to pierce, and counts them on this shot. */
function explode(world: World, index: number, x: number, y: number): void {
  const pool = world.projectiles;
  const hit = hitOf(pool, index);
  const reach = pool.splashRadius[index]!;
  world.hash.queryCircle(x, y, reach + maxEnemyRadius(world), scratch);
  const near: { index: number; distance: number }[] = [];
  for (const enemyIndex of scratch) {
    const enemies = world.enemies;
    if (enemies.alive[enemyIndex] !== 1 || enemies.hidden[enemyIndex] === 1) continue;
    const uid = enemies.uid[enemyIndex]!;
    if (alreadyHit(pool, index, uid)) continue;
    const def = world.enemyList[enemies.type[enemyIndex]!]!;
    const sneaky = (enemies.mods[enemyIndex]! & 1) !== 0;
    if (sneaky && !hit.seesSneaky) continue;
    if (def.immune.includes(hit.damageType)) continue;
    const distance = Math.hypot(enemies.x[enemyIndex]! - x, enemies.y[enemyIndex]! - y);
    if (distance - def.radius > reach) continue;
    near.push({ index: enemyIndex, distance });
  }
  near.sort((a, b) => a.distance - b.distance);
  const room = pool.pierce[index]! - pool.hits[index]!;
  for (const enemy of near.slice(0, Math.max(0, room))) {
    const uid = world.enemies.uid[enemy.index]!;
    remember(pool, index, uid);
    applyHit(world, enemy.index, hit, pool.hitUids[index]);
    world.events.push({ type: 'projectileHit', x, y, damageType: hit.damageType });
    pool.hits[index] = (pool.hits[index] ?? 0) + 1;
  }
}

function strike(world: World, index: number, enemyIndex: number): void {
  const pool = world.projectiles;
  const enemies = world.enemies;
  if (enemies.hidden[enemyIndex] === 1) return; // under a leaf pile: shots pass through
  const uid = enemies.uid[enemyIndex]!;
  if (alreadyHit(pool, index, uid)) return;
  const def = world.enemyList[enemies.type[enemyIndex]!]!;
  const hit = hitOf(pool, index);
  const sneaky = (enemies.mods[enemyIndex]! & 1) !== 0;
  if (sneaky && !hit.seesSneaky) return;
  if (def.immune.includes(hit.damageType)) return;
  if (pool.splashRadius[index]! > 0) {
    explode(world, index, pool.x[index]!, pool.y[index]!);
    pool.free(index);
    return;
  }
  remember(pool, index, uid);
  applyHit(world, enemyIndex, hit, pool.hitUids[index]);
  world.events.push({
    type: 'projectileHit',
    x: enemies.x[enemyIndex]!,
    y: enemies.y[enemyIndex]!,
    damageType: hit.damageType,
  });
  pool.hits[index] = (pool.hits[index] ?? 0) + 1;
  if ((pool.hits[index] ?? 0) >= (pool.pierce[index] ?? 0)) pool.free(index);
}

/** Move every shot, apply hits, and remove shots that are spent. */
export function stepProjectiles(world: World, dt: number): void {
  world.hash.rebuild(world.enemies);
  const pool = world.projectiles;
  moving.length = 0;
  for (const index of pool.aliveIndices) moving.push(index);
  const padding = maxEnemyRadius(world);
  for (const index of moving) {
    if (pool.alive[index] !== 1) continue;
    const x = pool.x[index]!;
    const y = pool.y[index]!;
    const step = Math.hypot(pool.vx[index]!, pool.vy[index]!) * dt;
    const remaining = pool.maxTravel[index]! - pool.traveled[index]!;
    const used = Math.min(step, Math.max(0, remaining));
    const scale = step === 0 ? 0 : used / step;
    const nx = x + pool.vx[index]! * dt * scale;
    const ny = y + pool.vy[index]! * dt * scale;
    pool.x[index] = nx;
    pool.y[index] = ny;
    pool.traveled[index] = pool.traveled[index]! + used;

    if (pool.arc[index] === 1) {
      if (pool.traveled[index]! >= pool.maxTravel[index]! - 1e-6) {
        explode(world, index, nx, ny);
        pool.free(index);
      }
      continue;
    }

    const reach = pool.radius[index]! + padding;
    const midX = (x + nx) / 2;
    const midY = (y + ny) / 2;
    const query = Math.hypot(nx - x, ny - y) / 2 + reach;
    world.hash.queryCircle(midX, midY, query, scratch);
    const along: { index: number; t: number }[] = [];
    for (const enemyIndex of scratch) {
      const enemies = world.enemies;
      if (enemies.alive[enemyIndex] !== 1) continue;
      const def = world.enemyList[enemies.type[enemyIndex]!]!;
      const limit = def.radius + pool.radius[index]!;
      if (distanceToSegment(enemies.x[enemyIndex]!, enemies.y[enemyIndex]!, x, y, nx, ny) > limit) continue;
      const dx = nx - x;
      const dy = ny - y;
      const len2 = dx * dx + dy * dy;
      const t = len2 === 0 ? 0 : ((enemies.x[enemyIndex]! - x) * dx + (enemies.y[enemyIndex]! - y) * dy) / len2;
      along.push({ index: enemyIndex, t });
    }
    along.sort((a, b) => a.t - b.t);
    for (const enemy of along) {
      if (pool.alive[index] !== 1) break;
      strike(world, index, enemy.index);
    }
    if (pool.alive[index] === 1 && pool.traveled[index]! >= pool.maxTravel[index]! - 1e-6) {
      pool.free(index);
    }
  }
}
