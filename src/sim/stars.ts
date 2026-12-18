/**
 * Stars for a win: 3 when no hearts were lost, 2 when at least half the starting hearts are left,
 * otherwise 1. Pure, so it can be tested without Phaser.
 */
export function starsForWin(heartsLeft: number, startHearts: number): 1 | 2 | 3 {
  if (heartsLeft >= startHearts) return 3;
  if (heartsLeft >= startHearts / 2) return 2;
  return 1;
}
