import { layerHp } from '../stats';
import { spawnOne } from './spawn';
import type { World } from '../world';

const bosses: number[] = [];

/** Spacing, in path units, between gloops a boss sheds so they do not stack on one spot. */
const SHED_SPACING = 22;

/** Boss moves that run on a timer: shed, hide, hop, shell, heal and dash. Phases are handled where damage lands. */
export function stepBosses(world: World, dt: number): void {
  if (world.phase !== 'running') return;
  const pool = world.enemies;
  bosses.length = 0;
  for (const index of pool.aliveIndices) {
    if (world.enemyList[pool.type[index]!]!.boss) bosses.push(index);
  }
  for (const index of bosses) {
    const def = world.enemyList[pool.type[index]!]!;
    const boss = def.boss;
    if (!boss || boss.move === 'phases') continue;
    pool.bossTimer[index] = pool.bossTimer[index]! - dt;
    if (pool.bossTimer[index]! > 1e-9) continue;
    const uid = pool.uid[index]!;
    const x = pool.x[index]!;
    const y = pool.y[index]!;
    const said = (move: 'shed' | 'hide' | 'reveal' | 'hop' | 'shell' | 'unshell' | 'heal' | 'dash' | 'dashEnd', toX = x, toY = y): void => {
      world.events.push({ type: 'bossMove', uid, enemyId: def.id, move, x, y, toX, toY });
    };
    if (boss.move === 'shed') {
      pool.bossTimer[index] = boss.interval;
      const count = boss.minCount + Math.floor(world.rng() * (boss.maxCount - boss.minCount + 1));
      const distance = pool.distance[index]!;
      for (let k = 0; k < count; k++) spawnOne(world, boss.gloop, {}, distance - k * SHED_SPACING, -1, pool.pathIndex[index]!);
      said('shed');
    } else if (boss.move === 'hide') {
      const hiding = pool.hidden[index] === 1;
      pool.hidden[index] = hiding ? 0 : 1;
      pool.bossTimer[index] = hiding ? boss.interval : boss.hideSeconds;
      said(hiding ? 'reveal' : 'hide');
    } else if (boss.move === 'shell') {
      const closed = pool.bossActive[index] === 1;
      pool.bossActive[index] = closed ? 0 : 1;
      pool.bossTimer[index] = closed ? boss.interval : boss.shellSeconds;
      said(closed ? 'unshell' : 'shell');
    } else if (boss.move === 'dash') {
      const dashing = pool.bossActive[index] === 1;
      pool.bossActive[index] = dashing ? 0 : 1;
      pool.bossTimer[index] = dashing ? boss.interval : boss.dashSeconds;
      said(dashing ? 'dashEnd' : 'dash');
    } else if (boss.move === 'heal') {
      pool.bossTimer[index] = boss.interval;
      const full = layerHp(def, pool.mods[index]!, world.blimpHpMult);
      if (pool.hp[index]! < full) {
        pool.hp[index] = Math.min(full, pool.hp[index]! + full * boss.healFraction);
        said('heal');
      }
    } else {
      pool.bossTimer[index] = boss.interval;
      const road = world.paths[pool.pathIndex[index]!] ?? world.path;
      const distance = Math.min(pool.distance[index]! + boss.hopDistance, Math.max(0, road.length - 1));
      const point = road.pointAt(distance);
      pool.distance[index] = distance;
      pool.x[index] = point[0];
      pool.y[index] = point[1];
      said('hop', point[0], point[1]);
    }
  }
}
