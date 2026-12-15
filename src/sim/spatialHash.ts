import type { EnemyPool } from './pools';

export const CELL_SIZE = 64;

function cellKey(x: number, y: number): string {
  return `${Math.floor(x / CELL_SIZE)},${Math.floor(y / CELL_SIZE)}`;
}

function circleOverlapsCell(x: number, y: number, radius: number, cellX: number, cellY: number): boolean {
  const left = cellX * CELL_SIZE;
  const top = cellY * CELL_SIZE;
  const nearestX = Math.min(Math.max(x, left), left + CELL_SIZE);
  const nearestY = Math.min(Math.max(y, top), top + CELL_SIZE);
  const dx = x - nearestX;
  const dy = y - nearestY;
  return dx * dx + dy * dy <= radius * radius;
}

/** Uniform grid of enemies. A query returns anyone whose cell touches the circle. */
export class SpatialHash {
  private readonly cells = new Map<string, number[]>();

  rebuild(pool: EnemyPool): void {
    this.cells.clear();
    for (const index of pool.aliveIndices) {
      const key = cellKey(pool.x[index]!, pool.y[index]!);
      const list = this.cells.get(key);
      if (list) list.push(index);
      else this.cells.set(key, [index]);
    }
  }

  queryCircle(x: number, y: number, radius: number, out: number[]): void {
    out.length = 0;
    const minX = Math.floor((x - radius) / CELL_SIZE);
    const maxX = Math.floor((x + radius) / CELL_SIZE);
    const minY = Math.floor((y - radius) / CELL_SIZE);
    const maxY = Math.floor((y + radius) / CELL_SIZE);
    for (let cellX = minX; cellX <= maxX; cellX++) {
      for (let cellY = minY; cellY <= maxY; cellY++) {
        if (!circleOverlapsCell(x, y, radius, cellX, cellY)) continue;
        const list = this.cells.get(`${cellX},${cellY}`);
        if (!list) continue;
        for (const index of list) out.push(index);
      }
    }
  }
}
