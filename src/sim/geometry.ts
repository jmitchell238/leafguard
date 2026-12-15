import type { Point, Polygon } from '../data/schema';
import type { BakedPath } from './path';

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Distance from a point to the baked path centerline. */
export function distanceToPath(path: BakedPath, x: number, y: number): number {
  const end = path.pointAt(path.length);
  if (path.length <= 0) return Math.hypot(x - end[0], y - end[1]);
  let best = Infinity;
  let previous = path.pointAt(0);
  const steps = Math.ceil(path.length);
  for (let i = 1; i <= steps; i++) {
    const next = path.pointAt(Math.min(path.length, i));
    const distance = distanceToSegment(x, y, previous[0], previous[1], next[0], next[1]);
    if (distance < best) best = distance;
    previous = next;
  }
  return best;
}

function pointInPolygon(x: number, y: number, polygon: Polygon): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    const crosses = a[1] > y !== b[1] > y;
    if (!crosses) continue;
    const xAtY = ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0];
    if (x < xAtY) inside = !inside;
  }
  return inside;
}

/** True when the circle touches the polygon, including the boundary. */
export function circleTouchesPolygon(x: number, y: number, radius: number, polygon: Polygon): boolean {
  if (polygon.length === 0) return false;
  if (pointInPolygon(x, y, polygon)) return true;
  for (let i = 0; i < polygon.length; i++) {
    const a: Point = polygon[i]!;
    const b: Point = polygon[(i + 1) % polygon.length]!;
    if (distanceToSegment(x, y, a[0], a[1], b[0], b[1]) <= radius) return true;
  }
  return false;
}
