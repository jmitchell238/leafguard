import type { EnemyMods, RoundDef, SpawnGroup } from '../../data/schema';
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
  // Gloops take the map's roads in turn, by spawn number: even takes the first road, odd the second. No randomness.
  let before = 0;
  for (const group of world.groups) {
    while (group.nextIndex < group.count && groupSpawnTime(group, group.nextIndex) <= elapsed + 1e-9) {
      spawnOne(world, group.enemy, group.mods, 0, -1, (before + group.nextIndex) % world.paths.length);
      group.nextIndex++;
    }
    before += group.count;
  }
  // Bosses walk in one after another, in the order of their arrival times.
  while (world.bossQueue.length > 0 && elapsed + 1e-9 >= world.bossQueue[0]!.at) {
    const next = world.bossQueue.shift()!;
    spawnBoss(world, next.id);
  }
}

export function spawnOne(world: World, enemyId: string, mods: EnemyMods, distance = 0, regrowCap = -1, pathIndex = 0): number {
  const type = world.enemyIndexById.get(enemyId);
  const def = world.enemiesById.get(enemyId);
  if (type === undefined || !def) return -1;
  const index = world.enemies.alloc();
  if (index < 0) return -1;
  const bits = modsToBits(mods);
  const dist = Math.max(0, distance);
  const point = (world.paths[pathIndex] ?? world.path).pointAt(dist);
  world.enemies.type[index] = type;
  world.enemies.mods[index] = bits;
  world.enemies.hp[index] = layerHp(def, bits, world.blimpHpMult);
  world.enemies.distance[index] = dist;
  world.enemies.pathIndex[index] = pathIndex;
  world.enemies.x[index] = point[0];
  world.enemies.y[index] = point[1];
  world.enemies.regrowCap[index] = regrowCap >= 0 ? regrowCap : type;
  world.events.push({ type: 'enemySpawned', uid: world.enemies.uid[index]!, enemyId });
  return index;
}

/**
 * The bosses a round brings, with the second each one walks in. A boss walks in together with the round's last group,
 * so the path is never empty before it: its anchor is a set share (joinsLastGroupAt) of the way through the spawn span
 * of the group that starts latest, plus its arrival delay.
 */
export function bossSchedule(round: RoundDef, world: World): { id: string; at: number }[] {
  let latest: SpawnGroup | undefined;
  for (const group of round.groups) if (!latest || group.start >= latest.start) latest = group;
  const anchor = (id: string): number => {
    if (!latest) return 0;
    const share = world.enemiesById.get(id)?.boss?.joinsLastGroupAt ?? 0;
    return latest.start + (latest.end - latest.start) * share;
  };
  if (round.bosses) {
    return round.bosses.map((entry) => ({ id: entry.id, at: anchor(entry.id) + entry.delay })).sort((a, b) => a.at - b.at);
  }
  if (round.boss === undefined) return [];
  return [{ id: round.boss, at: anchor(round.boss) + (world.enemiesById.get(round.boss)?.boss?.arrivalDelay ?? 0) }];
}

function spawnBoss(world: World, bossId: string): void {
  const def = world.enemiesById.get(bossId);
  const boss = def?.boss;
  if (!def || !boss) return;
  // King Jelly and Storm Squish start in phase one, wearing their helmets.
  const index = spawnOne(world, bossId, boss.move === 'phases' ? { helmet: true } : {});
  if (index < 0) return;
  world.enemies.bossTimer[index] = boss.move === 'phases' ? 0 : boss.interval;
  world.events.push({ type: 'bossSpawned', uid: world.enemies.uid[index]!, enemyId: bossId });
}

export function groupsFinished(world: World): boolean {
  return world.groups.every((group) => group.nextIndex >= group.count);
}
