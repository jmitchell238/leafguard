import type { TowerDef } from '../../data/schema';
import { circleTouchesPolygon, distanceToPath } from '../geometry';
import type { CommandResult } from '../types';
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
