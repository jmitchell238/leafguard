import type { World } from '../world';
import { groupsFinished } from './spawn';

export function finishRound(world: World): void {
  if (world.phase !== 'running') return;
  if (!groupsFinished(world) || world.bossPending !== null || world.enemies.count !== 0) return;
  const bonus = 100 + world.round;
  world.seeds += bonus;
  world.events.push({ type: 'roundEnded', round: world.round, bonus });
  if (world.round >= world.lastRound) {
    world.phase = 'victory';
    world.events.push({ type: 'victory' });
    return;
  }
  world.round += 1;
  world.phase = 'idle';
}
