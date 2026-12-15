import { expect, test } from 'vitest';
import { EnemyPool } from '../../src/sim/pools';
import { mulberry32 } from '../../src/sim/rng';
import { CELL_SIZE, SpatialHash } from '../../src/sim/spatialHash';

function cellOverlapsCircle(ex: number, ey: number, x: number, y: number, radius: number): boolean {
  const left = Math.floor(ex / CELL_SIZE) * CELL_SIZE;
  const top = Math.floor(ey / CELL_SIZE) * CELL_SIZE;
  const nearestX = Math.min(Math.max(x, left), left + CELL_SIZE);
  const nearestY = Math.min(Math.max(y, top), top + CELL_SIZE);
  const dx = x - nearestX;
  const dy = y - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

test('the hash matches a cell-by-cell search', () => {
  const rng = mulberry32(7);
  const pool = new EnemyPool();
  for (let n = 0; n < 1000; n++) {
    const index = pool.alloc();
    pool.x[index] = rng() * 2000 - 200;
    pool.y[index] = rng() * 1600 - 200;
  }
  const hash = new SpatialHash();
  hash.rebuild(pool);
  const found: number[] = [];
  for (let n = 0; n < 50; n++) {
    const x = rng() * 1600;
    const y = rng() * 1200;
    const radius = 20 + rng() * 200;
    hash.queryCircle(x, y, radius, found);
    const brute: number[] = [];
    for (const index of pool.aliveIndices) {
      if (cellOverlapsCircle(pool.x[index]!, pool.y[index]!, x, y, radius)) brute.push(index);
    }
    expect([...found].sort((a, b) => a - b)).toEqual(brute.sort((a, b) => a - b));
  }
});
