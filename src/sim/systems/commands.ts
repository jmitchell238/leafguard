import type { TowerDef, UpgradeDef } from '../../data/schema';
import { circleTouchesPolygon, distanceToPath } from '../geometry';
import { priceOf, upgradePriceOf } from './economy';
import { applyUpgrades, sellRefund } from '../stats';
import type { CommandResult, TowerState } from '../types';
import { canBuyUpgrade, maxedTiers } from '../upgrades';
import type { World } from '../world';

/**
 * True when the friend's footprint may sit at this spot.
 * `ignoreUid` skips one placed friend, so a friend being moved does not block its own new spot.
 */
export function canPlace(world: World, tower: TowerDef, x: number, y: number, ignoreUid?: number): boolean {
  const area = world.map.playArea;
  const radius = tower.footprint;
  if (x - radius < area.x || y - radius < area.y) return false;
  if (x + radius > area.x + area.width || y + radius > area.y + area.height) return false;
  const reach = world.map.trackWidth / 2 + radius;
  for (const road of world.paths) if (distanceToPath(road, x, y) < reach) return false;
  for (const blocker of world.map.blockers) {
    if (circleTouchesPolygon(x, y, radius, blocker.polygon)) return false;
  }
  // Open water (the sea): only a friend that may stand on water can go there.
  if (tower.placement === 'land') {
    for (const water of world.map.water) if (circleTouchesPolygon(x, y, radius, water)) return false;
  }
  for (const other of world.towers) {
    if (other.uid === ignoreUid) continue;
    const otherDef = world.towersById.get(other.towerId);
    const reach = radius + (otherDef?.footprint ?? 0);
    const dx = x - other.x;
    const dy = y - other.y;
    if (dx * dx + dy * dy < reach * reach) return false;
  }
  return true;
}

/** Spend the difficulty price and put a friend down. */
export function placeTower(world: World, towerId: string, x: number, y: number): CommandResult {
  const tower = world.towersById.get(towerId);
  if (!tower) return { ok: false, reason: 'unknown_tower' };
  if (!canPlace(world, tower, x, y)) return { ok: false, reason: 'bad_spot' };
  const price = priceOf(tower.cost, world);
  if (world.seeds < price) return { ok: false, reason: 'not_enough_seeds' };
  const towerUid = world.nextTowerUid;
  world.nextTowerUid += 1;
  world.seeds -= price;
  const tiers: [number, number, number] = world.debug.friendsMaxed ? maxedTiers(tower) : [0, 0, 0];
  world.towers.push({
    uid: towerUid,
    towerId: tower.id,
    x,
    y,
    tiers,
    targetMode: 'first',
    cooldown: 0,
    volley: 0,
    paid: price,
    attack: world.debug.friendsMaxed ? applyUpgrades(tower.baseAttack, ownedUpgrades(tower, tiers)) : { ...tower.baseAttack },
  });
  world.events.push({ type: 'towerPlaced', towerUid });
  return { ok: true, towerUid };
}

function findTower(world: World, towerUid: number): TowerState | undefined {
  return world.towers.find((tower) => tower.uid === towerUid);
}

export function ownedUpgrades(def: TowerDef, tiers: readonly [number, number, number]): UpgradeDef[] {
  return def.upgrades.filter((upgrade) => upgrade.tier <= tiers[upgrade.path]);
}

/** Buy the next tier on one path, at the difficulty price. */
export function upgradeTower(world: World, towerUid: number, path: 0 | 1 | 2): CommandResult {
  const tower = findTower(world, towerUid);
  if (!tower) return { ok: false, reason: 'unknown_tower' };
  const def = world.towersById.get(tower.towerId);
  if (!def) return { ok: false, reason: 'unknown_tower' };
  if (tower.tiers[path] >= 3) return { ok: false, reason: 'path_maxed' };
  const tier = (tower.tiers[path] + 1) as 1 | 2 | 3;
  if (!canBuyUpgrade(tower, path, tier)) return { ok: false, reason: 'locked_path' };
  const upgrade = def.upgrades.find((entry) => entry.path === path && entry.tier === tier);
  if (!upgrade) return { ok: false, reason: 'locked_path' };
  const price = upgradePriceOf(upgrade.cost, world);
  if (world.seeds < price) return { ok: false, reason: 'not_enough_seeds' };
  world.seeds -= price;
  tower.paid += price;
  tower.tiers[path] = tier;
  tower.attack = applyUpgrades(def.baseAttack, ownedUpgrades(def, tower.tiers));
  world.events.push({ type: 'towerUpgraded', towerUid, path, tier });
  return { ok: true };
}

/** Refund the difficulty's sellRate of every seed spent on this friend, rounded down. */
export function sellTower(world: World, towerUid: number): CommandResult {
  const index = world.towers.findIndex((tower) => tower.uid === towerUid);
  const tower = world.towers[index];
  if (!tower) return { ok: false, reason: 'unknown_tower' };
  const refund = sellRefund(tower.paid, world.sellRate);
  world.seeds += refund;
  world.towers.splice(index, 1);
  world.events.push({ type: 'towerSold', towerUid, refund });
  return { ok: true };
}

/** Move a placed friend for free. It keeps its upgrades, targeting, pops and cooldowns. */
export function moveFriend(world: World, towerUid: number, x: number, y: number): CommandResult {
  const tower = findTower(world, towerUid);
  if (!tower) return { ok: false, reason: 'unknown_tower' };
  const def = world.towersById.get(tower.towerId);
  if (!def) return { ok: false, reason: 'unknown_tower' };
  if (!canPlace(world, def, x, y, towerUid)) return { ok: false, reason: 'bad_spot' };
  tower.x = x;
  tower.y = y;
  world.events.push({ type: 'towerMoved', towerUid });
  return { ok: true, towerUid };
}
