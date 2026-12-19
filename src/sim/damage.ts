import type { DamageType, EnemyMods } from '../data/schema';
import { MOD_BOUNCY, MOD_HELMET, MOD_SNEAKY } from './pools';
import { inheritMods, layerHp } from './stats';
import { earnFromBoss } from './earn';
import { spawnOne } from './systems/spawn';
import type { Hit } from './types';
import type { World } from './world';

const REGROW_SECONDS = 3;

export function applyHit(world: World, enemyIndex: number, hit: Hit, projectileHitList?: number[]): void {
  const pool = world.enemies;
  if (pool.alive[enemyIndex] !== 1) return;
  const def = world.enemyList[pool.type[enemyIndex]!]!;
  const sneaky = (pool.mods[enemyIndex]! & 1) !== 0;
  if (sneaky && !hit.seesSneaky) return;
  if (pool.hidden[enemyIndex] === 1) return;
  // A boss in its shell is still there to be hit, but nothing hurts it.
  if (pool.bossActive[enemyIndex] === 1 && def.boss?.move === 'shell') return;
  if (def.immune.includes(hit.damageType)) return;

  if (hit.slowDuration > 0 && (!def.isBlimp || hit.slowsBlimps)) {
    const until = world.time + hit.slowDuration;
    if (pool.slowFactor[enemyIndex] === 1 || hit.slowFactor < pool.slowFactor[enemyIndex]!) {
      pool.slowFactor[enemyIndex] = hit.slowFactor;
    }
    if (until > pool.slowUntil[enemyIndex]!) pool.slowUntil[enemyIndex] = until;
  }

  const bonus = def.isBlimp ? hit.blimpBonus : 0;
  const dmg = hit.damage + bonus;
  if (dmg > 0) pool.hp[enemyIndex] = pool.hp[enemyIndex]! - dmg;

  while (pool.alive[enemyIndex] === 1 && pool.hp[enemyIndex]! <= 0) {
    const popped = popLayer(world, enemyIndex, hit, projectileHitList);
    if (!popped) break;
  }

  if (dmg > 0 && pool.alive[enemyIndex] === 1 && (pool.mods[enemyIndex]! & MOD_BOUNCY) !== 0) {
    if (pool.regrowTimer[enemyIndex]! < 0) pool.regrowTimer[enemyIndex] = REGROW_SECONDS;
  }
}

function popLayer(world: World, enemyIndex: number, hit: Hit, projectileHitList?: number[]): boolean {
  const pool = world.enemies;
  const def = world.enemyList[pool.type[enemyIndex]!]!;
  const leftover = Math.max(0, -pool.hp[enemyIndex]!);
  const bits = pool.mods[enemyIndex]!;
  if (def.boss?.move === 'phases' && (bits & MOD_HELMET) !== 0) {
    breakHelmet(world, enemyIndex, def.boss.summon, def.boss.summonCount ?? 1);
    return false;
  }
  const distance = pool.distance[enemyIndex]!;
  const road = pool.pathIndex[enemyIndex]!;
  const cap = pool.regrowCap[enemyIndex]!;
  const x = pool.x[enemyIndex]!;
  const y = pool.y[enemyIndex]!;
  world.seeds += def.cash;
  world.events.push({
    type: 'enemyPopped',
    uid: pool.uid[enemyIndex]!,
    enemyId: def.id,
    x,
    y,
    seeds: def.cash,
  });
  if (def.boss) earnFromBoss(world, x, y);

  const childIndexes: number[] = [];
  pool.free(enemyIndex);
  def.children.forEach((child, k) => {
    const childDef = world.enemiesById.get(child.id);
    if (!childDef) return;
    const childBits = inheritMods(bits, childDef);
    const childMods: EnemyMods = {};
    if ((childBits & MOD_SNEAKY) !== 0) childMods.sneaky = true;
    if ((childBits & MOD_BOUNCY) !== 0) childMods.bouncy = true;
    if ((childBits & MOD_HELMET) !== 0) childMods.helmet = true;
    for (let n = 0; n < child.count; n++) {
      const childDistance = Math.max(0, distance - (k + n) * 12);
      const spawned = spawnOne(world, child.id, childMods, childDistance, (bits & MOD_BOUNCY) !== 0 ? cap : -1, road);
      if (spawned >= 0) childIndexes.push(spawned);
    }
  });

  if ((bits & MOD_BOUNCY) !== 0 && dmgWasPositive(hit, def.isBlimp)) {
    for (const childIndex of childIndexes) {
      if ((pool.mods[childIndex]! & MOD_BOUNCY) !== 0 && pool.regrowTimer[childIndex]! < 0) {
        pool.regrowTimer[childIndex] = REGROW_SECONDS;
      }
    }
  }

  if (leftover > 0) {
    const follow: Hit = { ...hit, damage: leftover, blimpBonus: 0, slowDuration: 0 };
    for (const childIndex of childIndexes) {
      if (projectileHitList) projectileHitList.push(pool.uid[childIndex]!);
      applyHit(world, childIndex, follow, projectileHitList);
    }
  } else if (projectileHitList) {
    for (const childIndex of childIndexes) projectileHitList.push(pool.uid[childIndex]!);
  }
  return false;
}

/** King Jelly and Storm Squish: the helmet breaks, gloops are summoned, and the boss carries on at normal toughness. */
function breakHelmet(world: World, index: number, summon: string, count: number): void {
  const pool = world.enemies;
  const def = world.enemyList[pool.type[index]!]!;
  const bits = pool.mods[index]! & ~MOD_HELMET;
  const x = pool.x[index]!;
  const y = pool.y[index]!;
  const distance = pool.distance[index]!;
  const road = pool.pathIndex[index]!;
  pool.mods[index] = bits;
  pool.hp[index] = layerHp(def, bits, world.blimpHpMult);
  for (let n = 0; n < count; n++) spawnOne(world, summon, {}, Math.max(0, distance - n * 40), -1, road);
  world.events.push({ type: 'bossMove', uid: pool.uid[index]!, enemyId: def.id, move: 'phase', x, y, toX: x, toY: y });
}

function dmgWasPositive(hit: Hit, isBlimp: boolean): boolean {
  return hit.damage + (isBlimp ? hit.blimpBonus : 0) > 0;
}

export function layerHpOf(world: World, enemyId: string, bits: number): number {
  const def = world.enemiesById.get(enemyId);
  if (!def) return 0;
  return layerHp(def, bits, world.blimpHpMult);
}

export type { DamageType };
