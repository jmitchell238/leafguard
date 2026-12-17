import type { BakedPath } from '../../sim/path';

/** A stretch of one road that is drawn (the stretches it shares with an earlier road are left to that road). */
export interface RoadRange {
  path: number;
  start: number;
  end: number;
}

/** Where a road leaves or joins another: the board lays a patch of clean dirt here. */
export interface Junction {
  x: number;
  y: number;
  /** Heading of the road at this point, in radians. */
  angle: number;
}

const STEP = 3;
/** Closer than this to an earlier road counts as the same road. */
const SHARED = 4;

function samples(road: BakedPath): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let d = 0; d <= road.length; d += STEP) {
    const p = road.pointAt(d);
    out.push({ x: p[0], y: p[1] });
  }
  return out;
}

/**
 * Pure. A map with a fork or two entrances has several roads that share stretches. The first road is drawn whole;
 * every later road is drawn only where it is not on top of an earlier one, so a shared stretch looks like one road.
 * Junctions are the points where a drawn stretch starts or stops in the middle of a road.
 */
export function roadRanges(paths: BakedPath[]): { ranges: RoadRange[]; junctions: Junction[] } {
  const ranges: RoadRange[] = [];
  const junctions: Junction[] = [];
  const earlier: { x: number; y: number }[] = [];
  paths.forEach((road, index) => {
    const own = samples(road);
    if (index === 0) {
      ranges.push({ path: 0, start: 0, end: road.length });
    } else {
      let open: number | null = null;
      const close = (end: number): void => {
        if (open === null) return;
        if (end - open > 12) ranges.push({ path: index, start: open, end });
        open = null;
      };
      own.forEach((p, n) => {
        const d = Math.min(road.length, n * STEP);
        const shared = earlier.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < SHARED);
        if (!shared && open === null) open = d;
        else if (shared && open !== null) close(d);
      });
      close(road.length);
    }
    for (const p of own) earlier.push(p);
  });
  for (const r of ranges) {
    const road = paths[r.path]!;
    for (const [at, back] of [
      [r.start, false],
      [r.end, true],
    ] as const) {
      if ((!back && at <= 0) || (back && at >= road.length)) continue;
      const a = road.pointAt(Math.max(0, at - 4));
      const b = road.pointAt(Math.min(road.length, at + 4));
      junctions.push({ x: road.pointAt(at)[0], y: road.pointAt(at)[1], angle: Math.atan2(b[1] - a[1], b[0] - a[0]) });
    }
  }
  return { ranges, junctions };
}
