import type { AttackDef } from '../../data/schema';
import { applyHit } from '../damage';
import { MOD_SNEAKY } from '../pools';
import type { Hit } from '../types';
import type { World } from '../world';

const STRAIGHT_RADIUS = 12;
const RING_RADIUS = 8;
const ARC_SCATTER = 50;
const scratch: number[] = [];

function aimDegrees(fromX: number, fromY: number, toX: number, toY: number): number {
  return (Math.atan2(toY - fromY, toX - fromX) * 180) / Math.PI;
}

function velocity(degrees: number, speed: number): [number, number] {
  const rad = (degrees * Math.PI) / 180;
  return [Math.cos(rad) * speed, Math.sin(rad) * speed];
}

function enemySpeed(world: World, index: number): number {
  const pool = world.enemies;
  const def = world.enemyList[pool.type[index]!]!;
  const factor = world.time + 1e-3 >= pool.slowUntil[index]! ? 1 : pool.slowFactor[index]!;
  return def.speed * world.speedMult * factor;
}

/** Where the gloop will be when a shot of this speed arrives. */
export function predict(world: World, index: number, fromX: number, fromY: number, projectileSpeed: number): [number, number] {
  const pool = world.enemies;
  let aimX = pool.x[index]!;
  let aimY = pool.y[index]!;
  if (projectileSpeed <= 0) return [aimX, aimY];
  const speed = enemySpeed(world, index);
  for (let n = 0; n < 3; n++) {
    const time = Math.hypot(aimX - fromX, aimY - fromY) / projectileSpeed;
    const future = (world.paths[pool.pathIndex[index]!] ?? world.path).pointAt(pool.distance[index]! + speed * time);
    aimX = future[0];
    aimY = future[1];
  }
  return [aimX, aimY];
}

function launch(
  world: World,
  attack: AttackDef,
  x: number,
  y: number,
  vx: number,
  vy: number,
  radius: number,
  maxTravel: number,
  arc: boolean,
): number {
  const index = world.projectiles.alloc();
  if (index < 0) return -1;
  const pool = world.projectiles;
  pool.x[index] = x;
  pool.y[index] = y;
  pool.vx[index] = vx;
  pool.vy[index] = vy;
  pool.radius[index] = radius;
  pool.maxTravel[index] = maxTravel;
  pool.pierce[index] = attack.pierce;
  pool.splashRadius[index] = attack.splashRadius;
  pool.damage[index] = attack.damage;
  pool.slowFactor[index] = attack.slowFactor;
  pool.slowDuration[index] = attack.slowDuration;
  pool.blimpBonus[index] = attack.blimpBonus;
  pool.seesSneaky[index] = attack.seesSneaky ? 1 : 0;
  pool.slowsBlimps[index] = attack.slowsBlimps ? 1 : 0;
  pool.arc[index] = arc ? 1 : 0;
  pool.damageType[index] = attack.damageType;
  return index;
}

function spread(aim: number, index: number, count: number, spreadDeg: number): number {
  if (count <= 1) return aim;
  const start = (-spreadDeg * (count - 1)) / 2;
  return aim + start + index * spreadDeg;
}

/** Straight shots, led and fanned around the aim line. */
export function fireStraight(world: World, attack: AttackDef, x: number, y: number, towerUid: number, targetIndex: number): void {
  const [aimX, aimY] = predict(world, targetIndex, x, y, attack.projectileSpeed);
  const aim = aimDegrees(x, y, aimX, aimY);
  world.events.push({ type: 'towerFired', towerUid, kind: attack.kind, targetX: aimX, targetY: aimY });
  for (let n = 0; n < attack.count; n++) {
    const [vx, vy] = velocity(spread(aim, n, attack.count, attack.spreadDeg), attack.projectileSpeed);
    launch(world, attack, x, y, vx, vy, STRAIGHT_RADIUS, attack.range + 100, false);
  }
}

/** Lobbed shells. They explode on arrival and hit nothing along the way. */
export function fireArc(world: World, attack: AttackDef, x: number, y: number, towerUid: number, targetIndex: number): void {
  const [aimX, aimY] = predict(world, targetIndex, x, y, attack.projectileSpeed);
  world.events.push({ type: 'towerFired', towerUid, kind: attack.kind, targetX: aimX, targetY: aimY });
  const count = Math.max(1, attack.count);
  for (let k = 0; k < count; k++) {
    let landX = aimX;
    let landY = aimY;
    if (count >= 2) {
      const deg = 90 + (k * 360) / count;
      const rad = (deg * Math.PI) / 180;
      landX = aimX + Math.cos(rad) * ARC_SCATTER;
      landY = aimY + Math.sin(rad) * ARC_SCATTER;
    }
    const angle = aimDegrees(x, y, landX, landY);
    const [vx, vy] = velocity(angle, attack.projectileSpeed);
    const distance = Math.hypot(landX - x, landY - y);
    launch(world, attack, x, y, vx, vy, STRAIGHT_RADIUS, distance, true);
  }
}

function hasTarget(world: World, x: number, y: number, attack: AttackDef): boolean {
  world.hash.rebuild(world.enemies);
  world.hash.queryCircle(x, y, attack.range + 60, scratch);
  for (const index of scratch) {
    const pool = world.enemies;
    if (pool.alive[index] !== 1 || pool.hidden[index] === 1) continue;
    const def = world.enemyList[pool.type[index]!]!;
    const sneaky = (pool.mods[index]! & MOD_SNEAKY) !== 0;
    if (sneaky && !attack.seesSneaky) continue;
    if (def.immune.includes(attack.damageType)) continue;
    const distance = Math.hypot(pool.x[index]! - x, pool.y[index]! - y);
    if (distance - def.radius <= attack.range) return true;
  }
  return false;
}

/** Quills around the friend. Volleys alternate by half a step. Fires only if something is in range. */
export function fireRing(world: World, attack: AttackDef, x: number, y: number, towerUid: number, volley: number): boolean {
  if (!hasTarget(world, x, y, attack)) return false;
  world.events.push({ type: 'towerFired', towerUid, kind: attack.kind, targetX: x, targetY: y });
  const count = Math.max(1, attack.count);
  const step = 360 / count;
  const offset = volley % 2 === 1 ? 180 / count : 0;
  for (let k = 0; k < count; k++) {
    const [vx, vy] = velocity(offset + k * step, attack.projectileSpeed);
    launch(world, attack, x, y, vx, vy, RING_RADIUS, attack.range, false);
  }
  return true;
}

function hitFrom(attack: AttackDef): Hit {
  return {
    damage: attack.damage,
    damageType: attack.damageType,
    slowFactor: attack.slowFactor,
    slowDuration: attack.slowDuration,
    slowsBlimps: attack.slowsBlimps,
    blimpBonus: attack.blimpBonus,
    seesSneaky: attack.seesSneaky,
  };
}

/** Instant ring. Nearest first, up to pierce. Does nothing when nobody is there. */
export function firePulse(world: World, attack: AttackDef, x: number, y: number, towerUid: number): boolean {
  world.hash.rebuild(world.enemies);
  world.hash.queryCircle(x, y, attack.range + 60, scratch);
  const near: { index: number; distance: number }[] = [];
  for (const index of scratch) {
    const pool = world.enemies;
    if (pool.alive[index] !== 1 || pool.hidden[index] === 1) continue;
    const def = world.enemyList[pool.type[index]!]!;
    const sneaky = (pool.mods[index]! & MOD_SNEAKY) !== 0;
    if (sneaky && !attack.seesSneaky) continue;
    if (def.immune.includes(attack.damageType)) continue;
    const distance = Math.hypot(pool.x[index]! - x, pool.y[index]! - y);
    if (distance - def.radius > attack.range) continue;
    near.push({ index, distance });
  }
  if (near.length === 0) return false;
  near.sort((a, b) => a.distance - b.distance);
  world.events.push({ type: 'towerFired', towerUid, kind: attack.kind, targetX: x, targetY: y });
  const hit = hitFrom(attack);
  const seen: number[] = [];
  for (const enemy of near.slice(0, attack.pierce)) {
    const uid = world.enemies.uid[enemy.index]!;
    seen.push(uid);
    applyHit(world, enemy.index, hit, seen);
    world.events.push({
      type: 'projectileHit',
      x: world.enemies.x[enemy.index] ?? x,
      y: world.enemies.y[enemy.index] ?? y,
      damageType: attack.damageType,
    });
  }
  return true;
}

/** A single straight shot along an angle. Tests use this when they do not want leading. */
export function launchStraight(world: World, attack: AttackDef, x: number, y: number, degrees: number): number {
  const [vx, vy] = velocity(degrees, attack.projectileSpeed);
  return launch(world, attack, x, y, vx, vy, STRAIGHT_RADIUS, attack.range + 100, false);
}
