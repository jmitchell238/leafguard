import type { EnemyDef } from '../../data/schema';
import { applyUpgrades } from '../stats';
import type { CommandResult, FailReason } from '../types';
import { maxedTiers } from '../upgrades';
import type { World } from '../world';
import { ownedUpgrades } from './commands';

/** Seeds for popping this gloop and everything inside it, as if it had been popped layer by layer. */
function chainCash(def: EnemyDef, byId: ReadonlyMap<string, EnemyDef>): number {
  let total = def.cash;
  for (const child of def.children) {
    const childDef = byId.get(child.id);
    if (childDef) total += child.count * chainCash(childDef, byId);
  }
  return total;
}

/** Leaf Storm: pop every gloop on the board except bosses. Returns how many popped. */
function popAll(world: World): number {
  const pool = world.enemies;
  let popped = 0;
  for (const index of [...pool.aliveIndices]) {
    const def = world.enemyList[pool.type[index]!]!;
    if (def.boss) continue;
    const seeds = chainCash(def, world.enemiesById);
    world.seeds += seeds;
    world.events.push({ type: 'enemyPopped', uid: pool.uid[index]!, enemyId: def.id, x: pool.x[index]!, y: pool.y[index]!, seeds });
    pool.free(index);
    popped += 1;
  }
  return popped;
}

/**
 * What a power-up would touch right now, for the preview. Leaf Storm: every gloop it will pop (not bosses).
 * Snail Shell: every gloop on the path. Golden Acorn: every friend that still has upgrades to gain (uids).
 * Seed Rain and Heart Berry touch only a counter, so they return nothing.
 */
export function previewTargets(world: World, powerupId: string): number[] {
  const item = world.source.powerups.items.find((entry) => entry.id === powerupId);
  if (!item) return [];
  if (item.effect === 'maxFriend') {
    return world.towers.filter((tower) => tower.tiers.some((tier) => tier < 3)).map((tower) => tower.uid);
  }
  if (item.effect !== 'slow' && item.effect !== 'popAll') return [];
  const pool = world.enemies;
  const uids: number[] = [];
  for (const index of pool.aliveIndices) {
    if (item.effect === 'popAll' && world.enemyList[pool.type[index]!]!.boss) continue;
    uids.push(pool.uid[index]!);
  }
  return uids;
}

/**
 * Why a power-up cannot be used right now (null = it can). Used to refuse a tap before any preview starts.
 * For the Golden Acorn this only asks whether any friend could gain from it; the chosen friend is checked on use.
 */
export function powerupRefusal(world: World, powerupId: string): FailReason | null {
  if (world.phase === 'victory' || world.phase === 'defeat') return 'game_over';
  const item = world.source.powerups.items.find((entry) => entry.id === powerupId);
  if (!item) return 'unknown_powerup';
  if ((world.backpack[powerupId] ?? 0) <= 0) return 'none_left';
  const running = world.phase === 'running';
  if ((item.effect === 'slow' || item.effect === 'popAll') && !running) return 'not_running';
  if (item.effect === 'hearts' && world.hearts >= world.startHearts) return 'not_needed';
  if (item.effect === 'seeds') return null;
  if (previewTargets(world, powerupId).length === 0 && item.effect !== 'hearts') return 'not_needed';
  return null;
}

/**
 * Spend one power-up from the backpack. A power-up that cannot do anything right now is refused
 * and stays in the backpack. Allowed in boss rounds. Never touches stars.
 */
export function usePowerup(world: World, powerupId: string, towerUid?: number): CommandResult {
  if (world.phase === 'victory' || world.phase === 'defeat') return { ok: false, reason: 'game_over' };
  const item = world.source.powerups.items.find((entry) => entry.id === powerupId);
  if (!item) return { ok: false, reason: 'unknown_powerup' };
  if ((world.backpack[powerupId] ?? 0) <= 0) return { ok: false, reason: 'none_left' };
  const running = world.phase === 'running';

  if (item.effect !== 'maxFriend') {
    const refusal = powerupRefusal(world, powerupId);
    if (refusal) return { ok: false, reason: refusal };
  }

  if (item.effect === 'slow') {
    world.snailUntil = world.time + item.seconds;
    world.snailFactor = item.factor;
  } else if (item.effect === 'maxFriend') {
    const tower = world.towers.find((entry) => entry.uid === towerUid);
    const def = tower ? world.towersById.get(tower.towerId) : undefined;
    if (!tower || !def) return { ok: false, reason: 'unknown_tower' };
    if (tower.tiers.every((tier) => tier >= 3)) return { ok: false, reason: 'not_needed' };
    // A gift: `paid` is left alone, so selling it refunds only what was really spent.
    tower.tiers = maxedTiers(def);
    tower.attack = applyUpgrades(def.baseAttack, ownedUpgrades(def, tower.tiers));
  } else if (item.effect === 'seeds') {
    world.seeds += item.amount;
  } else if (item.effect === 'hearts') {
    if (world.hearts >= world.startHearts) return { ok: false, reason: 'not_needed' };
    world.hearts = Math.min(world.startHearts, world.hearts + item.amount);
  } else {
    if (!running) return { ok: false, reason: 'not_running' };
    if (popAll(world) === 0) return { ok: false, reason: 'not_needed' };
  }

  world.backpack[powerupId] = (world.backpack[powerupId] ?? 0) - 1;
  world.events.push({ type: 'powerupUsed', powerupId, towerUid: item.effect === 'maxFriend' ? towerUid : undefined });
  return { ok: true };
}
