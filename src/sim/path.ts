import type { Point } from '../data/schema';

export interface BakedPath {
  length: number;
  pointAt(distance: number): Point;
}

function curvePoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number, tension: number): Point {
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  const m1x = tension * (p2[0] - p0[0]);
  const m1y = tension * (p2[1] - p0[1]);
  const m2x = tension * (p3[0] - p1[0]);
  const m2y = tension * (p3[1] - p1[1]);
  return [h00 * p1[0] + h10 * m1x + h01 * p2[0] + h11 * m2x, h00 * p1[1] + h10 * m1y + h01 * p2[1] + h11 * m2y];
}

function atArc(points: Point[], distances: number[], distance: number): Point {
  if (distance <= 0) return [points[0]![0], points[0]![1]];
  const last = distances.length - 1;
  if (distance >= distances[last]!) return [points[last]![0], points[last]![1]];
  let lo = 0;
  let hi = last;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (distances[mid]! <= distance) lo = mid;
    else hi = mid;
  }
  const span = distances[hi]! - distances[lo]!;
  const f = span === 0 ? 0 : (distance - distances[lo]!) / span;
  const a = points[lo]!;
  const b = points[hi]!;
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** Bake a Catmull-Rom spline into one sample per world unit of arc length. */
export function bake(points: Point[], tension: number): BakedPath {
  if (points.length === 0) {
    return { length: 0, pointAt: () => [0, 0] };
  }
  if (points.length === 1) {
    const only = points[0]!;
    return { length: 0, pointAt: () => [only[0], only[1]] };
  }

  const dense: Point[] = [];
  const distances: number[] = [];
  let total = 0;
  const steps = 64;
  const push = (point: Point): void => {
    if (dense.length > 0) {
      const prev = dense[dense.length - 1]!;
      total += Math.hypot(point[0] - prev[0], point[1] - prev[1]);
    }
    dense.push(point);
    distances.push(total);
  };

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(points.length - 1, i + 2)]!;
    for (let step = 0; step < steps; step++) {
      push(curvePoint(p0, p1, p2, p3, step / steps, tension));
    }
  }
  const end = points[points.length - 1]!;
  push([end[0], end[1]]);

  const length = total;
  const count = Math.max(1, Math.ceil(length));
  const table: Point[] = new Array(count + 1);
  for (let i = 0; i <= count; i++) {
    table[i] = atArc(dense, distances, Math.min(length, i));
  }

  return {
    length,
    pointAt(distance: number): Point {
      if (distance <= 0) return [table[0]![0], table[0]![1]];
      if (distance >= length) {
        const last = table[table.length - 1]!;
        return [last[0], last[1]];
      }
      const index = Math.floor(distance);
      const fraction = distance - index;
      const a = table[index]!;
      const b = table[Math.min(table.length - 1, index + 1)]!;
      return [a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction];
    },
  };
}
