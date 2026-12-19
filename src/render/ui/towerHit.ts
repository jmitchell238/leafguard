/** Pure tap hit-box for placed friends. No Phaser. */
export interface TowerPoint {
  uid: number;
  x: number;
  y: number;
}

/**
 * The friend a tap at (x, y) lands on, or undefined. The box is tall, over the whole drawn animal
 * (head to feet), at least 120 wide, so small friends like the bee and bear are as easy to tap as the rest.
 * When boxes overlap the nearest friend wins.
 */
export function towerAtPoint(towers: readonly TowerPoint[], x: number, y: number): { uid: number } | undefined {
  let best: { uid: number; d: number } | undefined;
  for (const tower of towers) {
    const dx = x - tower.x;
    const dy = y - tower.y;
    if (Math.abs(dx) > 60 || dy < -75 || dy > 70) continue;
    const d = dx * dx + dy * dy;
    if (!best || d < best.d) best = { uid: tower.uid, d };
  }
  return best;
}
