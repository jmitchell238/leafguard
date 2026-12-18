import type { TowerDef } from '../../data/schema';
import type { World } from '../world';
import { canPlace } from './commands';

export interface Spot {
  x: number;
  y: number;
}

/**
 * Where a friend dropped at (x, y) should end up: the same spot if it is allowed, otherwise the
 * nearest allowed spot within `radius`, or null when there is none.
 * Pure and deterministic: rings of candidates grow outward by `step`; the first ring with any allowed
 * spot wins, and inside a ring the first angle (starting east, going clockwise) wins.
 */
export function nearestValidSpot(
  world: World,
  tower: TowerDef,
  x: number,
  y: number,
  radius: number,
  step: number,
  ignoreUid?: number,
): Spot | null {
  if (canPlace(world, tower, x, y, ignoreUid)) return { x, y };
  if (!(step > 0)) return null;
  for (let r = step; r <= radius + 1e-9; r += step) {
    const count = Math.max(12, Math.ceil((2 * Math.PI * r) / step));
    let best: Spot | null = null;
    for (let i = 0; i < count; i++) {
      const angle = (2 * Math.PI * i) / count;
      const sx = Math.round((x + Math.cos(angle) * r) * 100) / 100;
      const sy = Math.round((y + Math.sin(angle) * r) * 100) / 100;
      if (canPlace(world, tower, sx, sy, ignoreUid)) {
        best = { x: sx, y: sy };
        break;
      }
    }
    if (best) return best;
  }
  return null;
}
