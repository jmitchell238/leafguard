import type { TowerDef, UpgradeDef } from '../../data/schema';
import { circleTouchesPolygon, distanceToPath } from '../geometry';
import { applyUpgrades } from '../stats';
import type { CommandResult, TowerState } from '../types';
import { canBuyUpgrade } from '../upgrades';
import type { World } from '../world';

/** True when the friend's footprint may sit at this spot. */
export function canPlace(world: World, tower: TowerDef, x: number, y: number): boolean {
  const area = world.map.playArea;
  const radius = tower.footprint;
  if (x - radius < area.x || y - radius < area.y) return false;
  if (x + radius > area.x + area.width || y + radius > area.y + area.height) return false;
  if (distanceToPath(world.path, x, y) < world.map.trackWidth / 2 + radius) return false;
  for (const blocker of world.map.blockers) {
    if (circleTouchesPolygon(x, y, radius, blocker.polygon)) return false;
  }
  for (const other of world.towers) {
    const otherDef = world.towersById.get(other.towerId);
    const reach = radius + (otherDef?.footprint ?? 0);
    const dx = x - other.x;
    const dy = y - other.y;
    if (dx * dx + dy * dy < reach * reach) return false;
  }
  return true;
}

/** Spend the base cost and put a friend down. Difficulty prices come later. */
export function placeTower(world: World, towerId: string, x: number, y: number): CommandResult {
  const tower = world.towersById.get(towerId);
  if (!tower) return { ok: false, reason: 'unknown_tower' };
  if (!canPlace(world, tower, x, y)) return { ok: false, reason: 'bad_spot' };
  if (world.seeds < tower.cost) return { ok: false, reason: 'not_enough_seeds' };
  const towerUid = world.nextTowerUid;
  world.nextTowerUid += 1;
  world.seeds -= tower.cost;
  world.towers.push({
    uid: towerUid,
    towerId: tower.id,
    x,
    y,
    tiers: [0, 0, 0],
    targetMode: 'first',
    cooldown: 0,
    volley: 0,
    paid: tower.cost,
    attack: { ...tower.baseAttack },
  });
  world.events.push({ type: 'towerPlaced', towerUid });
  return { ok: true, towerUid };
}

function findTower(world: World, towerUid: number): TowerState | undefined {
  return world.towers.find((tower) => tower.uid === towerUid);
}

function ownedUpgrades(def: TowerDef, tiers: readonly [number, number, number]): UpgradeDef[] {
  return def.upgrades.filter((upgrade) => upgrade.tier <= tiers[upgrade.path]);
}

/** Buy the next tier on one path. Price is the base cost until difficulty pricing. */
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
  if (world.seeds < upgrade.cost) return { ok: false, reason: 'not_enough_seeds' };
  world.seeds -= upgrade.cost;
  tower.paid += upgrade.cost;
  tower.tiers[path] = tier;
  tower.attack = applyUpgrades(def.baseAttack, ownedUpgrades(def, tower.tiers));
  world.events.push({ type: 'towerUpgraded', towerUid, path, tier });
  return { ok: true };
}

/** Refund 70% of every seed spent on this friend, rounded down. */
export function sellTower(world: World, towerUid: number): CommandResult {
  const index = world.towers.findIndex((tower) => tower.uid === towerUid);
  const tower = world.towers[index];
  if (!tower) return { ok: false, reason: 'unknown_tower' };
  const refund = Math.floor(0.7 * tower.paid);
  world.seeds += refund;
  world.towers.splice(index, 1);
  world.events.push({ type: 'towerSold', towerUid, refund });
  return { ok: true };
}
