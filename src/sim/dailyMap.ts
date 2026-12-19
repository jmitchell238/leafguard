import type { DailyMapConfig } from '../data/dailyMap';
import type { MapDef, MapTheme, Point, Polygon, TowerDef } from '../data/schema';
import { circleTouchesPolygon } from './geometry';
import { bake, type BakedPath } from './path';
import { mulberry32 } from './rng';

/**
 * The Daily Surprise: a map made from nothing but the date ('YYYY-MM-DD'), the same on every device.
 * Pure: no clock and no built-in randomness. The date is hashed into a seed, and every choice comes from that seed.
 * The result has the same shape as a file in data/maps, so the sim, the board and the validators treat it like any other map.
 */

/** What the generator needs from the game data: the maps (for round bands and seeds) and the friends (for the room check). */
export interface DailySource {
  maps: readonly MapDef[];
  towers: readonly TowerDef[];
}

const ID_PREFIX = 'daily-';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function dailyMapId(date: string): string {
  return `${ID_PREFIX}${date}`;
}

/** The date inside a daily map id, or null when the id is not a daily map's. */
export function dateOfDailyId(id: string): string | null {
  if (!id.startsWith(ID_PREFIX)) return null;
  const date = id.slice(ID_PREFIX.length);
  return DATE.test(date) ? date : null;
}

/** FNV-1a: text to a 32-bit number. */
export function hashText(text: string): number {
  let hash = 2166136261;
  for (let n = 0; n < text.length; n++) {
    hash ^= text.charCodeAt(n);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

type Rng = () => number;

const between = (rng: Rng, lo: number, hi: number): number => lo + (hi - lo) * rng();
const betweenIn = (rng: Rng, range: readonly [number, number]): number => between(rng, range[0], range[1]);
const round = (n: number): number => Math.round(n);
const intBetween = (rng: Rng, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo + 1));

function weighted<T>(rng: Rng, list: readonly { weight: number }[] & readonly T[]): T {
  const total = list.reduce((sum, item) => sum + item.weight, 0);
  let at = rng() * total;
  for (const item of list) {
    at -= item.weight;
    if (at < 0) return item;
  }
  return list[list.length - 1]!;
}

/** The motif on the day's sticker, chosen by the date. */
export function motifFor(date: string, config: DailyMapConfig): DailyMapConfig['motifs'][number] {
  return config.motifs[hashText(`${date}:motif`) % config.motifs.length]!;
}

/** The theme (look) of the day. */
export function themeFor(date: string, config: DailyMapConfig): DailyMapConfig['themes'][number] {
  return config.themes[hashText(`${date}:theme`) % config.themes.length]!;
}

// ---------- roads ----------

/** A lane layout: lanes run along one axis and are stacked across the other, joined by wide turns. Returns control points. */
function snake(rng: Rng, config: DailyMapConfig): Point[] {
  const l = config.layout;
  const vertical = rng() < l.verticalChance;
  const lanes = l.laneCounts[Math.floor(rng() * l.laneCounts.length)]!;
  const along: [number, number] = vertical
    ? [betweenIn(rng, l.verticalAlongStart), betweenIn(rng, l.verticalAlongEnd)]
    : [betweenIn(rng, l.alongStart), betweenIn(rng, l.alongEnd)];
  const acrossA = vertical ? l.verticalAcrossStart : l.acrossStart;
  const acrossB = vertical ? l.verticalAcrossEnd : l.acrossEnd;
  const gap = (acrossB - acrossA) / (lanes - 1);
  // Lanes start at the near edge (left or top); sometimes the stack is turned round so the road starts at the far side.
  const flip = rng() < 0.5;
  const across = (i: number): number => (flip ? acrossB - i * gap : acrossA + i * gap);
  const wiggle = Math.max(8, Math.min(l.maxWiggle, (gap - config.checks.minRoadGap - 20) / 2));
  const bulge = Math.min(l.turnBulge, gap * 0.38);
  const out: Point[] = [];
  const put = (v: number, u: number): void => {
    out.push(vertical ? [round(u), round(v)] : [round(v), round(u)]);
  };
  for (let i = 0; i < lanes; i++) {
    const forward = i % 2 === 0;
    const from = i === 0 ? -l.offBoard : forward ? along[0] : along[1];
    const to = forward ? along[1] : along[0];
    const interior = intBetween(rng, 2, 3);
    put(from, across(i));
    for (let k = 1; k <= interior; k++) {
      const v = from + ((to - from) * k) / (interior + 1) + between(rng, -30, 30);
      put(v, across(i) + between(rng, -wiggle, wiggle));
    }
    put(to, across(i));
    if (i < lanes - 1) put(to + (forward ? bulge : -bulge), (across(i) + across(i + 1)) / 2);
  }
  return out;
}

/** Two roads that come in from the left and meet before the treehouse. Returns each road's control points. */
function fork(rng: Rng, config: DailyMapConfig): Point[][] {
  const l = config.layout;
  const end: Point = [round(betweenIn(rng, l.forkEndX)), round(betweenIn(rng, l.forkEndY))];
  const join: Point = [end[0] - 240, end[1]];
  const make = (startY: number): Point[] => {
    const points: Point[] = [[-l.offBoard, round(startY)]];
    const phase = rng() * Math.PI * 2;
    const steps = 4;
    const x0 = 200;
    const x1 = join[0] - 140;
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const x = x0 + (x1 - x0) * t;
      const smooth = t * t * t;
      const y = startY + (end[1] - startY) * smooth + Math.sin(phase + k * 1.7) * l.forkWiggle * (1 - t * 0.5);
      points.push([round(x), round(y)]);
    }
    points.push(join, end);
    return points;
  };
  return [make(betweenIn(rng, l.forkStartA)), make(betweenIn(rng, l.forkStartB))];
}

// ---------- checks ----------

function samples(road: BakedPath, step: number): Point[] {
  const out: Point[] = [];
  for (let d = 0; d < road.length; d += step) out.push(road.pointAt(d));
  out.push(road.pointAt(road.length));
  return out;
}

const SAMPLE = 10;

/**
 * True when the roads stay inside the board, never touch themselves, and keep apart from each other
 * (except where they come together near the treehouse), so there is room for friends beside every stretch.
 */
export function roadsAreClear(map: MapDef, config: DailyMapConfig): boolean {
  const { minRoadGap, minLoopArc, mergeZone, boardInset } = config.checks;
  const area = map.playArea;
  const roads = map.paths.map((path) => bake(path.points, path.tension));
  const lines = roads.map((road) => samples(road, SAMPLE));
  for (let r = 0; r < roads.length; r++) {
    const road = roads[r]!;
    const line = lines[r]!;
    // The road starts past an edge; once it has come inside the board it must stay there.
    let entered = false;
    for (const [x, y] of line) {
      const inside =
        x >= area.x + boardInset && x <= area.x + area.width - boardInset && y >= area.y + boardInset && y <= area.y + area.height - boardInset;
      if (inside) entered = true;
      else if (entered) return false;
    }
    if (!entered) return false;
    for (let a = 0; a < line.length; a++) {
      for (let b = a + 1; b < line.length; b++) {
        if ((b - a) * SAMPLE < minLoopArc) continue;
        const p = line[a]!;
        const q = line[b]!;
        if (Math.hypot(p[0] - q[0], p[1] - q[1]) < minRoadGap) return false;
      }
    }
    for (let s = r + 1; s < roads.length; s++) {
      const other = roads[s]!;
      const otherLine = lines[s]!;
      for (let a = 0; a < line.length; a++) {
        if (a * SAMPLE > road.length - mergeZone) break;
        for (let b = 0; b < otherLine.length; b++) {
          if (b * SAMPLE > other.length - mergeZone) break;
          const p = line[a]!;
          const q = otherLine[b]!;
          if (Math.hypot(p[0] - q[0], p[1] - q[1]) < minRoadGap) return false;
        }
      }
    }
  }
  return true;
}

function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** How many places on a grid a friend of this footprint could stand (the sim's own rules, without a World). */
export function countSpots(map: MapDef, footprint: number, grid: number): number {
  const area = map.playArea;
  const roads = map.paths.map((path) => samples(bake(path.points, path.tension), 12));
  const reach = map.trackWidth / 2 + footprint;
  let count = 0;
  for (let y = area.y + footprint; y <= area.y + area.height - footprint; y += grid) {
    for (let x = area.x + footprint; x <= area.x + area.width - footprint; x += grid) {
      let ok = true;
      for (const line of roads) {
        for (let n = 1; n < line.length; n++) {
          const a = line[n - 1]!;
          const b = line[n]!;
          // Quick reject: a segment this far away (12 units long) cannot be within reach.
          if (Math.abs(a[0] - x) > reach + 12 || Math.abs(a[1] - y) > reach + 12) continue;
          if (distanceToSegment(x, y, a[0], a[1], b[0], b[1]) < reach) {
            ok = false;
            break;
          }
        }
        if (!ok) break;
      }
      if (!ok) continue;
      for (const blocker of map.blockers) {
        if (circleTouchesPolygon(x, y, footprint, blocker.polygon)) {
          ok = false;
          break;
        }
      }
      if (ok) count += 1;
    }
  }
  return count;
}

// ---------- scenery ----------

const rect = (x: number, y: number, w: number, h: number): Polygon => [
  [round(x), round(y)],
  [round(x + w), round(y)],
  [round(x + w), round(y + h)],
  [round(x), round(y + h)],
];

/** Groves, rocks and maybe a pond, set on open ground away from every road and the treehouse. */
function scenery(rng: Rng, config: DailyMapConfig, map: MapDef): MapDef['blockers'] {
  const b = config.blockers;
  const area = map.playArea;
  const roads = map.paths.map((path) => samples(bake(path.points, path.tension), 12));
  const house = map.treehouse;
  const out: MapDef['blockers'] = [];
  const wanted: { kind: 'tree' | 'rock' | 'pond'; w: number; h: number }[] = [];
  const groves = intBetween(rng, b.groves[0], b.groves[1]);
  const rocks = intBetween(rng, b.rocks[0], b.rocks[1]);
  for (let n = 0; n < groves; n++) wanted.push({ kind: 'tree', w: betweenIn(rng, b.grove.w), h: b.grove.h });
  for (let n = 0; n < rocks; n++) wanted.push({ kind: 'rock', w: betweenIn(rng, b.rock.w), h: b.rock.h });
  if (rng() < b.pondChance) wanted.push({ kind: 'pond', w: betweenIn(rng, b.pond.w), h: betweenIn(rng, b.pond.h) });
  const counts = { tree: 0, rock: 0, pond: 0 };
  for (const want of wanted) {
    for (let attempt = 0; attempt < b.tries; attempt++) {
      const x = between(rng, area.x + 70, area.x + area.width - 70 - want.w);
      const y = between(rng, area.y + 90, area.y + area.height - 90 - want.h);
      const polygon = rect(x, y, want.w, want.h);
      const reach = map.trackWidth / 2 + b.roadClearance;
      if (roads.some((line) => line.some((p) => circleTouchesPolygon(p[0], p[1], reach, polygon)))) continue;
      if (circleTouchesPolygon(house.x + 70, house.y - 70, b.houseClearance, polygon)) continue;
      if (out.some((other) => overlaps(other.polygon, polygon, 40))) continue;
      counts[want.kind] += 1;
      out.push({ id: `${want.kind}_${counts[want.kind]}`, kind: want.kind, polygon });
      break;
    }
  }
  return out;
}

function overlaps(a: Polygon, b: Polygon, pad: number): boolean {
  const box = (poly: Polygon): { x0: number; y0: number; x1: number; y1: number } => ({
    x0: Math.min(...poly.map((p) => p[0])),
    y0: Math.min(...poly.map((p) => p[1])),
    x1: Math.max(...poly.map((p) => p[0])),
    y1: Math.max(...poly.map((p) => p[1])),
  });
  const p = box(a);
  const q = box(b);
  return p.x0 - pad < q.x1 && q.x0 - pad < p.x1 && p.y0 - pad < q.y1 && q.y0 - pad < p.y1;
}

// ---------- the map ----------

function assemble(date: string, config: DailyMapConfig, source: MapDef, theme: MapDef['theme'], roads: Point[][]): MapDef {
  const end = roads[0]![roads[0]!.length - 1]!;
  return {
    id: dailyMapId(date),
    name: config.name,
    difficulty: source.difficulty,
    theme,
    level: { ...source.level },
    // Generated maps have no painted picture: the board is dressed from the theme, like every other map.
    background: '',
    overlay: '',
    world: { ...source.world },
    playArea: { ...source.playArea },
    trackWidth: source.trackWidth,
    paths: roads.map((points, id) => ({ id, tension: 0.5, points })),
    blockers: [],
    water: [],
    treehouse: { x: end[0] - 70, y: end[1] - 20 },
  };
}

/** The same date always gives the same map. */
export function generateDailyMap(date: string, source: DailySource, config: DailyMapConfig): MapDef {
  if (!DATE.test(date)) throw new Error(`generateDailyMap: bad date ${date}`);
  const pick = mulberry32(hashText(`${date}:look`));
  const theme = themeFor(date, config).theme;
  const band = weighted(pick, config.bands);
  const forked = pick() < config.layout.twoRoadChance;
  const base = source.maps.find((map) => map.id === band.map);
  if (!base) throw new Error(`data/dailyMap.json: unknown band map ${band.map}`);
  const squirrel = source.towers.reduce((a, b) => (b.footprint < a.footprint ? b : a));
  const biggest = source.towers.reduce((a, b) => (b.footprint > a.footprint ? b : a));
  const { minSpots, bigSpotShare, spotGrid, attempts } = config.checks;

  let last: MapDef | null = null;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const rng = mulberry32(hashText(`${date}:layout:${attempt}`));
    const roads = forked ? fork(rng, config) : [snake(rng, config)];
    const map = assemble(date, config, base, theme, roads);
    last = map;
    if (!roadsAreClear(map, config)) continue;
    map.blockers = scenery(rng, config, map);
    if (map.blockers.length < config.blockers.minBlockers) continue;
    if (countSpots(map, squirrel.footprint, spotGrid) < minSpots) continue;
    if (countSpots(map, biggest.footprint, spotGrid) < minSpots * bigSpotShare) continue;
    return map;
  }
  // No attempt passed (the data makes this very unlikely): keep the last road with open ground, no scenery.
  return last!;
}
