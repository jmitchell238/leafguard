import type { EnemyMods, SpawnGroup } from '../../data/schema';
import { layerHp, modsToBits } from '../stats';
import type { World } from '../world';

export interface LiveGroup {
  enemy: string;
  count: number;
  start: number;
  end: number;
  mods: EnemyMods;
  nextIndex: number;
}

export function groupSpawnTime(group: LiveGroup, index: number): number {
  if (group.count <= 1) return group.start;
  return group.start + ((group.end - group.start) * index) / (group.count - 1);
}

export function liveGroups(groups: SpawnGroup[]): LiveGroup[] {
  return groups.map((group) => ({
    enemy: group.enemy,
    count: group.count,
    start: group.start,
    end: group.end,
    mods: group.mods ?? {},
    nextIndex: 0,
  }));
}

export function spawnDue(world: World): void {
  if (world.phase !== 'running') return;
  const elapsed = world.time - world.roundStartedAt;
  for (const group of world.groups) {
    while (group.nextIndex < group.count && groupSpawnTime(group, group.nextIndex) <= elapsed + 1e-9) {
      spawnOne(world, group.enemy, group.mods);
      group.nextIndex++;
    }
  }
}

export function spawnOne(world: World, enemyId: string, mods: EnemyMods, distance = 0, regrowCap = -1): number {
  const type = world.enemyIndexById.get(enemyId);
  const def = world.enemiesById.get(enemyId);
  if (type === undefined || !def) return -1;
  const index = world.enemies.alloc();
  if (index < 0) return -1;
  const bits = modsToBits(mods);
  const dist = Math.max(0, distance);
  const point = world.path.pointAt(dist);
  world.enemies.type[index] = type;
  world.enemies.mods[index] = bits;
  world.enemies.hp[index] = layerHp(def, bits, world.blimpHpMult);
  world.enemies.distance[index] = dist;
  world.enemies.x[index] = point[0];
  world.enemies.y[index] = point[1];
  world.enemies.regrowCap[index] = regrowCap >= 0 ? regrowCap : type;
  world.events.push({ type: 'enemySpawned', uid: world.enemies.uid[index]!, enemyId });
  return index;
}

export function groupsFinished(world: World): boolean {
  return world.groups.every((group) => group.nextIndex >= group.count);
}
