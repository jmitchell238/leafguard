import type { MapDef, Point } from '../../data/schema';
import kit from '../../../public/assets/kit.json';
import kitAutumn from '../../../public/assets/kit_autumn.json';
import kitPond from '../../../public/assets/kit_pond.json';
import kitSnow from '../../../public/assets/kit_snow.json';
import kitTwilight from '../../../public/assets/kit_twilight.json';
import kitBeach from '../../../public/assets/kit_beach.json';
import kitMushroom from '../../../public/assets/kit_mushroom.json';
import kitOrchard from '../../../public/assets/kit_orchard.json';
import kitCanyon from '../../../public/assets/kit_canyon.json';
import kitCloud from '../../../public/assets/kit_cloud.json';
import { circleTouchesPolygon } from '../../sim/geometry';
import type { BakedPath } from '../../sim/path';
import { mulberry32 } from '../../sim/rng';
import { kitFrame, sceneryFrame, type KitName } from '../art';
import type { MapTheme } from './themes';

/**
 * The map dresser. Pure: no Phaser, no Math.random.
 * Given the map, its baked path, a theme and a seed, it returns a list of
 * pictures to stamp. The board draws them once into one texture.
 * The road itself is drawn by board.ts; the dresser only keeps decor off it.
 */

export type DecorFrame = KitName | 'pond' | 'treehouse' | 'shadow';
export type DecorRole = 'patch' | 'shadow' | 'tree' | 'bush' | 'prop' | 'flower' | 'pond' | 'water' | 'treehouse';

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export interface Decor {
  frame: DecorFrame;
  /** Where the picture's anchor lands. Trees: the foot of the trunk. */
  x: number;
  y: number;
  /** World units per picture pixel. */
  scale: number;
  /** Squash for soft shadows. 1 for everything else. */
  stretchY: number;
  flipX: boolean;
  rotation: number;
  tint: number;
  alpha: number;
  /** Add light instead of covering (for light blotches). */
  add: boolean;
  /** Draw order: lower first. Layer first, then y. */
  depth: number;
  role: DecorRole;
  /** Trees, bushes, logs, fences, ponds and the treehouse. */
  big: boolean;
  /** Reaches up (trees, bushes): kept out of the top bar. */
  tall: boolean;
  /** The picture's solid mass, as circles in world units. */
  clear: Circle[];
}

/** The whole baked picture, in world units. Past the play area it is margin: the screen shows it on wide or tall windows. */
export interface Extent {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface DressInput {
  /** When given, the dresser also fills the margins out to this rectangle. Without it only the 1600 x 1200 board is dressed. */
  extent?: Extent;
  map: MapDef;
  path: BakedPath;
  /** Every road of the map when it has more than one (a fork, two entrances). Defaults to just path. */
  paths?: BakedPath[];
  theme: MapTheme;
  /** True when a friend may stand here. Big decor never sits on such a spot. */
  canStand: (x: number, y: number) => boolean;
}

export const LAYER = {
  patch: 0,
  road: 1,
  ground: 2,
  shadow: 3,
  object: 4,
} as const;
export const DEPTH_STRIDE = 2000;

/** The counter strip across the top and the shop strip on the right. */
export const TOP_BAR = 100;
export const SHOP_X = 1360;
/** Crowns may tuck this far up under the counter bar. */
const TOP_TUCK = 56;
/** How far the road runs on past each end of the path, in world units, before the forest swallows it. */
export const ROAD_EXTENSION = 170;
/** Margin trees may reach this far over the edge of the play area. */
const MARGIN_TUCK = 70;

interface Info {
  w: number;
  h: number;
  origin: Point;
  /** Solid mass circles in picture pixels. */
  mass: [number, number, number][];
}

const kitFrames = {
  ...kit.frames,
  ...kitAutumn.frames,
  ...kitPond.frames,
  ...kitSnow.frames,
  ...kitTwilight.frames,
  ...kitBeach.frames,
  ...kitMushroom.frames,
  ...kitOrchard.frames,
  ...kitCanyon.frames,
  ...kitCloud.frames,
} as Record<
  string,
  { frame: { w: number; h: number } }
>;

/** The kit's lakes: their anchor is the middle of the picture, and the water is most of it. */
const POOL_FRAMES: readonly string[] = ['pond_big', 'pond_small', 'snow_pond', 'twilight_pool', 'beach_pool_big', 'beach_pool_small', 'orchard_pond', 'canyon_oasis', 'cloud_pool'];

function isTree(frame: DecorFrame): boolean {
  return frame.startsWith('tree_') || frame === 'sapling';
}

const infoCache = new Map<DecorFrame, Info>();

function info(frame: DecorFrame): Info {
  const cached = infoCache.get(frame);
  if (cached) return cached;
  let made: Info;
  if (frame === 'shadow') {
    made = { w: 128, h: 128, origin: [64, 64], mass: [] };
  } else if (frame === 'pond') {
    made = { w: 720, h: 405, origin: [360, 205], mass: [[360, 205, 118]] };
  } else if (frame === 'treehouse') {
    made = { w: 512, h: 512, origin: [256, 256], mass: [[256, 255, 130]] };
  } else {
    const size = kitFrames[kitFrame(frame)]?.frame;
    if (!size) throw new Error(`dress: kit has no frame ${frame}`);
    const { w, h } = size;
    if (POOL_FRAMES.includes(frame)) {
      made = { w, h, origin: [w / 2, h / 2], mass: [[w / 2, h / 2, Math.min(w, h) * 0.4]] };
    } else if (isTree(frame)) {
      const r = w * 0.41;
      const mass: [number, number, number][] = [];
      const bottom = h * 0.78;
      for (let cy = r; cy < bottom + r * 0.5; cy += Math.max(r * 0.9, 1)) mass.push([w / 2, Math.min(cy, bottom - r * 0.2), r]);
      mass.push([w / 2, h * 0.94, w * 0.07]);
      made = { w, h, origin: [w / 2, h * 0.985], mass };
    } else {
      made = { w, h, origin: [w / 2, h * 0.9], mass: [[w / 2, h * 0.55, Math.max(w, h) * 0.42]] };
    }
  }
  infoCache.set(frame, made);
  return made;
}

export function kitSize(frame: DecorFrame): { w: number; h: number; origin: Point } {
  const i = info(frame);
  return { w: i.w, h: i.h, origin: i.origin };
}

/** The texture key a frame lives under. */
export function frameKey(frame: DecorFrame, shadowKey: string): string {
  if (frame === 'shadow') return shadowKey;
  if (frame === 'pond' || frame === 'treehouse') return sceneryFrame(frame);
  return kitFrame(frame);
}

/** Visible size of the pond picture in pixels (the rest is empty margin). */
const POND_VISIBLE = { w: 404, h: 236 };

/**
 * Which ends of the path run out past the board edge (into the woods). Those get the road running on and trees
 * closing round it. An end that lies inside the play area (a treehouse at the spiral's centre) is left alone.
 */
export function offBoardEnds(map: MapDef, path: BakedPath): { head: boolean; tail: boolean } {
  const area = map.playArea;
  const off = (p: Point): boolean => p[0] <= area.x || p[1] <= area.y || p[0] >= area.x + area.width || p[1] >= area.y + area.height;
  return { head: off(path.pointAt(0)), tail: off(path.pointAt(path.length)) };
}

type Rng = () => number;

function between(rng: Rng, lo: number, hi: number): number {
  return lo + (hi - lo) * rng();
}

function pick<T>(rng: Rng, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length) % list.length]!;
}

function bounds(polygon: Point[]): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of polygon) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY };
}

type Extra = Partial<Pick<Decor, 'flipX' | 'rotation' | 'tint' | 'alpha' | 'add' | 'stretchY' | 'big' | 'tall'>>;

export function dressMap(input: DressInput): Decor[] {
  const { map, path, theme, canStand, extent } = input;
  const rng = mulberry32(theme.seed);
  const out: Decor[] = [];
  const half = map.trackWidth / 2;
  const area = map.playArea;
  const left = area.x;
  const right = Math.min(area.x + area.width, SHOP_X);
  const top = area.y;
  const bottom = area.y + area.height;
  const house = { x: map.treehouse.x + 70, y: map.treehouse.y - 70 };

  const line: Point[] = [];
  const roads = input.paths ?? [path];
  for (const road of roads) {
    for (let d = 0; d <= road.length; d += 4) line.push(road.pointAt(d));
    line.push(road.pointAt(road.length));
  }
  const pathDistance = (x: number, y: number): number => {
    let best = Infinity;
    for (const p of line) {
      const dx = p[0] - x;
      const dy = p[1] - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < best) best = d2;
    }
    return Math.max(0, Math.sqrt(best) - 2.5);
  };
  const nearBlocker = (x: number, y: number, radius: number): boolean =>
    map.blockers.some((blocker) => circleTouchesPolygon(x, y, radius, blocker.polygon));
  /** Open water (the sea) takes no trees, props or flowers. */
  const inWater = (x: number, y: number, radius: number): boolean =>
    map.water.some((polygon) => circleTouchesPolygon(x, y, radius, polygon));

  const make = (
    frame: DecorFrame,
    role: DecorRole,
    layer: number,
    x: number,
    y: number,
    scale: number,
    extra: Extra = {},
    sortY: number = y,
  ): Decor => {
    const i = info(frame);
    const flipX = extra.flipX ?? false;
    const clear: Circle[] = i.mass.map(([cx, cy, r]) => ({
      x: x + (flipX ? -1 : 1) * (cx - i.origin[0]) * scale,
      y: y + (cy - i.origin[1]) * scale,
      r: r * scale,
    }));
    return {
      frame,
      x,
      y,
      scale,
      stretchY: extra.stretchY ?? 1,
      flipX,
      rotation: extra.rotation ?? 0,
      tint: extra.tint ?? 0xffffff,
      alpha: extra.alpha ?? 1,
      add: extra.add ?? false,
      depth: layer * DEPTH_STRIDE + sortY,
      role,
      big: extra.big ?? false,
      tall: extra.tall ?? false,
      clear,
    };
  };

  /** Distance from a point to the play area (0 inside). */
  const playGap = (x: number, y: number): number =>
    Math.hypot(Math.max(left - x, 0, x - (area.x + area.width)), Math.max(top - y, 0, y - bottom));
  const inPlay = (x: number, y: number): boolean => playGap(x, y) === 0;
  /** The road past each end of the path, as points, so trees keep off it while it is drawn. */
  const roadTails: Point[] = [];
  const openEnds = (): { road: BakedPath; from: number; toward: number }[] => {
    const list: { road: BakedPath; from: number; toward: number }[] = [];
    const seen: Point[] = [];
    const add = (road: BakedPath, from: number, toward: number): void => {
      const at = road.pointAt(from);
      if (seen.some((q) => Math.hypot(q[0] - at[0], q[1] - at[1]) < 40)) return;
      seen.push(at);
      list.push({ road, from, toward });
    };
    for (const road of roads) {
      const open = offBoardEnds(map, road);
      if (open.head) add(road, 0, 6);
      if (open.tail) add(road, road.length, road.length - 6);
    }
    return list;
  };
  if (extent) {
    for (const { road, from, toward } of openEnds()) {
      const a = road.pointAt(from);
      const b = road.pointAt(toward);
      const len = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      for (let k = 0; k <= ROAD_EXTENSION; k += 8) {
        roadTails.push([a[0] + ((a[0] - b[0]) / len) * k, a[1] + ((a[1] - b[1]) / len) * k]);
      }
    }
  }
  const roadDistance = (x: number, y: number): number => {
    let best = pathDistance(x, y);
    for (const p of roadTails) best = Math.min(best, Math.max(0, Math.hypot(p[0] - x, p[1] - y) - 2.5));
    return best;
  };

  const acceptsMargin = (d: Decor): boolean => {
    if (!extent || inPlay(d.x, d.y) || canStand(d.x, d.y)) return false;
    if (d.x < extent.left - 80 || d.x > extent.right + 80 || d.y > extent.bottom + 160 || d.y < extent.top - 40) return false;
    for (const c of d.clear) {
      const gap = playGap(c.x, c.y);
      if (gap === 0 || c.r - gap > MARGIN_TUCK) return false;
      if (inWater(c.x, c.y, c.r * 0.6)) return false;
      if (roadDistance(c.x, c.y) < c.r + half + theme.pathMargin) return false;
      if (Math.hypot(c.x - house.x, c.y - house.y) < c.r + 120) return false;
    }
    return true;
  };

  const accepts = (d: Decor, margin = false): boolean => {
    if (margin) return acceptsMargin(d);
    if (canStand(d.x, d.y)) return false;
    if (d.x > SHOP_X || d.x < -120 || d.y > bottom + 140) return false;
    if (d.tall && d.y < TOP_BAR) return false;
    for (const c of d.clear) {
      if (inWater(c.x, c.y, c.r * 0.6)) return false;
      if (c.x + c.r > SHOP_X + 40) return false;
      if (d.tall && c === d.clear[0] && c.y - c.r < TOP_BAR - TOP_TUCK) return false;
      if (pathDistance(c.x, c.y) < c.r + half + theme.pathMargin) return false;
      if (Math.hypot(c.x - house.x, c.y - house.y) < c.r + 120) return false;
    }
    return true;
  };

  const bigCrowns: Circle[] = [];

  const shadowFor = (d: Decor): void => {
    const i = info(d.frame);
    const width = i.w * d.scale;
    const tree = isTree(d.frame);
    out.push(
      make(
        'shadow',
        'shadow',
        LAYER.shadow,
        d.x > SHOP_X ? d.x + width * 0.1 : Math.min(SHOP_X, d.x + width * 0.1),
        d.y - (tree ? 2 : 0),
        (width * (tree ? 0.95 : 1.0)) / 128,
        { stretchY: 0.34, alpha: tree ? 0.4 : 0.42 },
        d.y - 1,
      ),
    );
  };

  /** Put a big picture down at about this height, shrinking it until it clears the path, the bars and the treehouse. */
  const placeBig = (
    frame: DecorFrame,
    role: DecorRole,
    x: number,
    y: number,
    height: number,
    minHeight: number,
    flipX: boolean,
    tall: boolean,
    spread = 0,
    margin = false,
  ): Decor | null => {
    const fh = info(frame).h;
    let h = height;
    while (h >= minHeight) {
      const d = make(frame, role, LAYER.object, x, y, h / fh, { flipX, big: true, tall });
      const crown = d.clear[0]!;
      const crowded =
        spread > 0 && bigCrowns.some((o) => Math.hypot(o.x - crown.x, o.y - crown.y) < spread * (o.r + crown.r));
      if (accepts(d, margin) && !crowded) {
        out.push(d);
        bigCrowns.push(crown);
        shadowFor(d);
        return d;
      }
      h *= 0.9;
    }
    return null;
  };

  /** A small thing on the ground: clear of the road, blockers and the treehouse. Not "big". */
  const placeGround = (frame: DecorFrame, role: DecorRole, x: number, y: number, height: number, flipX = false): Decor | null => {
    const i = info(frame);
    const s = height / i.h;
    const reach = (Math.max(i.w, i.h) * s) / 2;
    if (x < left + reach || x > right - reach || y < top + reach * 0.5 || y > bottom - 4) return null;
    if (pathDistance(x, y) < half + reach + 6) return null;
    if (nearBlocker(x, y, reach * 0.6) || inWater(x, y, reach * 0.6)) return null;
    if (Math.hypot(x - house.x, y - house.y) < 130) return null;
    const d = make(frame, role, LAYER.ground, x, y, s, { flipX });
    out.push(d);
    return d;
  };

  const tree = (): KitName => pick(rng, theme.trees);

  // 1. Soft blotches on the grass, dark and warm light, for large-scale variation.
  const bc = theme.blotch.cell;
  for (let gy = top - bc; gy < bottom + bc; gy += bc) {
    for (let gx = left - bc; gx < right + bc; gx += bc) {
      const x = gx + rng() * bc;
      const y = gy + rng() * bc;
      const size = between(rng, 320, 560);
      const dark = rng() < 0.55;
      if (x > SHOP_X || y > bottom + 100 || y < top - 100 || x < left - 100) continue;
      out.push(
        make(
          'shadow',
          'patch',
          LAYER.patch,
          x,
          y,
          size / 128,
          dark
            ? { tint: theme.blotch.dark, alpha: theme.blotch.darkAlpha * between(rng, 0.7, 1.3), stretchY: between(rng, 0.6, 1) }
            : { tint: theme.blotch.light, alpha: theme.blotch.lightAlpha * between(rng, 0.7, 1.3), add: true, stretchY: between(rng, 0.6, 1) },
        ),
      );
    }
  }

  // 2. Each blocker becomes a little scene.
  for (const blocker of map.blockers) {
    const b = bounds(blocker.polygon);
    const w = b.maxX - b.minX;
    const h = b.maxY - b.minY;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const scene = theme.scenes?.[blocker.id];
    if (scene) {
      // A landmark stands in for the usual trees: a cabin, a snowman, a harvest heap.
      placeBig(scene.frame, 'prop', cx, b.maxY - 4, scene.height, scene.height * 0.7, false, true);
      const flank = scene.flank ?? [];
      flank.forEach((frame, i) => {
        const side = i % 2 === 0 ? -1 : 1;
        placeBig(frame, 'bush', cx + side * (w * 0.38 + Math.floor(i / 2) * 14), b.maxY + between(rng, 2, 10), between(rng, 46, 70), 26, rng() < 0.5, true);
      });
    } else if (blocker.kind === 'tree') {
      const count = w >= 200 ? 3 : 2;
      const mainSlot = Math.floor(rng() * count);
      const used: KitName[] = [];
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const x = b.minX + w * (0.16 + 0.68 * t) + between(rng, -w * 0.05, w * 0.05);
        const y = b.maxY - 4 - rng() * Math.min(h * 0.45, 44);
        const main = i === mainSlot;
        let species = main ? pick(rng, theme.bigTrees) : tree();
        for (let tries = 0; tries < 4 && used.includes(species); tries++) species = main ? pick(rng, theme.bigTrees) : tree();
        used.push(species);
        placeBig(species, 'tree', x, y, main ? between(rng, 190, 240) : between(rng, 120, 170), 60, rng() < 0.5, true);
      }
      for (let i = 0; i < 3; i++) {
        const x = b.minX + w * between(rng, 0.04, 0.96);
        placeBig(pick(rng, theme.understory), 'bush', x, b.maxY + between(rng, 0, 12), between(rng, 44, 66), 26, rng() < 0.5, true);
      }
      const mushrooms = placeBig(theme.treeFoot, 'prop', b.minX + w * between(rng, 0.1, 0.9), b.maxY + between(rng, 2, 12), between(rng, 30, 38), 20, rng() < 0.5, false);
      void mushrooms;
    } else if (blocker.kind === 'rock') {
      for (let i = 0; i < 3; i++) {
        const t = (i + 0.5) / 3;
        const x = b.minX + w * (0.12 + 0.76 * t) + between(rng, -8, 8);
        const y = cy + between(rng, -h * 0.05, h * 0.35);
        placeBig(theme.rocks[i % theme.rocks.length]!, 'prop', x, y, i === 1 ? between(rng, 60, 74) : between(rng, 42, 56), 24, rng() < 0.5, false);
      }
      placeBig(pick(rng, theme.understory), 'bush', b.minX + w * between(rng, 0.05, 0.25), b.maxY + 6, between(rng, 40, 56), 24, rng() < 0.5, true);
      placeBig(theme.tuft, 'bush', b.minX + w * between(rng, 0.7, 0.95), b.maxY + 6, between(rng, 34, 46), 20, rng() < 0.5, true);
    } else {
      const pool = theme.pond;
      let a: number;
      let bb: number;
      if (pool) {
        // A painted lake from the kit, stretched to the blocker (its grassy rim reaches a little past the polygon).
        const frame = theme.pondSmall && h < 190 ? theme.pondSmall : pool.frame;
        const pi = info(frame);
        const s = Math.max(w / (pi.w * 0.9), h / (pi.h * 0.86));
        const sy = Math.min(1.3, Math.max(0.6, h / (pi.h * 0.86) / s));
        out.push(make(frame, 'pond', LAYER.ground, cx, cy, s, { big: true, stretchY: sy }, cy));
        a = (pi.w * s) / 2;
        bb = (pi.h * s * sy) / 2;
      } else {
        const s = Math.max((w + 24) / POND_VISIBLE.w, (h + 36) / POND_VISIBLE.h);
        out.push(make('pond', 'pond', LAYER.ground, cx, cy, s, { big: true }, cy));
        a = (POND_VISIBLE.w * s) / 2;
        bb = (POND_VISIBLE.h * s) / 2;
      }
      // Lily pads float on the water.
      const floatSize = theme.pondFloatSize;
      for (let i = 0; i < (theme.pondFloat.length > 0 ? 3 : 0); i++) {
        const ang = rng() * Math.PI * 2;
        const rad = between(rng, 0.05, 0.5);
        const lh = between(rng, floatSize[0], floatSize[1]);
        const pad = theme.pondFloat[i % theme.pondFloat.length]!;
        out.push(make(pad, 'water', LAYER.ground, cx + Math.cos(ang) * a * rad * 0.8, cy + Math.sin(ang) * bb * rad * 0.7, lh / info(pad).h, { flipX: rng() < 0.5 }, cy + 2 + i));
      }
      const around = 8;
      for (let i = 0; i < around; i++) {
        const angle = ((i + rng() * 0.8) / around) * Math.PI * 2;
        const x = cx + Math.cos(angle) * a * 0.92;
        const y = cy + Math.sin(angle) * bb * 0.84;
        const kind = i % 4;
        const [ringA, ringB, ringC, ringD] = theme.pondRing;
        if (kind === 0) placeBig(ringA, 'prop', x, y, between(rng, 30, 44), 18, rng() < 0.5, false);
        else if (kind === 1) placeBig(ringB, 'bush', x, y + 8, between(rng, 40, 54), 24, rng() < 0.5, true);
        else if (kind === 2) placeBig(ringC, 'bush', x, y + 6, between(rng, 34, 46), 20, rng() < 0.5, true);
        else placeBig(ringD, 'prop', x, y + 6, between(rng, 30, 40), 20, rng() < 0.5, false);
      }
    }
  }

  // 3. The tree line: crowns peek in from the edges of the board, in a mix of kinds.
  let lastTree: KitName | null = null;
  const tryEdge = (x: number, y: number, treesOk: boolean): number => {
    if (treesOk) {
      let species = tree();
      for (let tries = 0; tries < 4 && species === lastTree; tries++) species = tree();
      const d = placeBig(species, 'tree', x, y, between(rng, 170, 270), 70, rng() < 0.5, true, 0.95);
      if (d) {
        lastTree = species;
        return d.clear[0]!.r * between(rng, 1.0, 1.3);
      }
    }
    const bush = placeBig(pick(rng, theme.bushes), 'bush', x, y, between(rng, 56, 88), 30, rng() < 0.5, true, 0.8);
    if (bush) return bush.clear[0]!.r * between(rng, 1.0, 1.3);
    return 40;
  };

  for (let row = 0; row < 2; row++) {
    const outward = row * 46;
    for (let y = top + 10; y < bottom + 20; ) {
      y += tryEdge(between(rng, -34, 12) - outward * 0.6, y + between(rng, -6, 6), true) * 0.9 + 6;
    }
    for (let x = left - 20; x < right + 10; ) {
      x += tryEdge(x + between(rng, -6, 6), bottom - 24 + between(rng, 6, 26) + outward * 0.4, true) * 0.9 + 6;
    }
    for (let y = top + 10; y < bottom + 20; ) {
      y += tryEdge(right - 14 - between(rng, 0, 20) - outward * 0.2, y + between(rng, -6, 6), true) * 0.9 + 6;
    }
    if (row === 0) {
      for (let x = left; x < right; ) {
        x += tryEdge(x + between(rng, -6, 6), top + 8 + between(rng, 0, 12), false) * 0.9 + 6;
      }
    }
  }

  // 4. A few storybook props along the edges: logs, stumps, fences, a signpost.
  const edgeSpots = (): Point[] => {
    const spots: Point[] = [];
    for (let i = 0; i < 40; i++) {
      const side = Math.floor(rng() * 3);
      if (side === 0) spots.push([between(rng, 4, 22), between(rng, top + 40, bottom - 40)]);
      else if (side === 1) spots.push([between(rng, 60, right - 60), between(rng, bottom - 24, bottom - 4)]);
      else spots.push([between(rng, right - 24, right - 6), between(rng, top + 40, bottom - 40)]);
    }
    return spots;
  };
  const dropProp = (frame: KitName, height: number, count: number): void => {
    let placed = 0;
    for (const [x, y] of edgeSpots()) {
      if (placed >= count) break;
      const d = placeBig(frame, 'prop', x, y, height, height * 0.8, rng() < 0.5, false);
      if (d) placed += 1;
    }
  };
  for (const prop of theme.edgeProps) dropProp(prop.frame, prop.height, prop.count);

  // 5. Flower patches and clover, in clusters on open grass; mushrooms and ferns at tree feet.
  const centers: Point[] = [];
  for (let attempt = 0; attempt < 600 && centers.length < theme.flowerClusters; attempt++) {
    const x = between(rng, left + 40, right - 40);
    const y = between(rng, top + 40, bottom - 40);
    if (pathDistance(x, y) < half + 50) continue;
    if (nearBlocker(x, y, 30) || inWater(x, y, 40)) continue;
    if (Math.hypot(x - house.x, y - house.y) < 150) continue;
    if (centers.some((q) => Math.hypot(q[0] - x, q[1] - y) < theme.flowerSpacing)) continue;
    centers.push([x, y]);
    const n = 3 + Math.floor(rng() * 3);
    for (let g = 0; g < n; g++) {
      const gx = x + between(rng, -34, 34);
      const gy = y + between(rng, -22, 22);
      placeGround(pick(rng, theme.flowers), 'flower', gx, gy, between(rng, 26, 44), rng() < 0.5);
    }
  }
  for (const d of [...out]) {
    if (d.role !== 'tree' || rng() < 0.4) continue;
    const gx = d.x + between(rng, -50, 50);
    const gy = d.y + between(rng, 4, 20);
    const small = rng() < 0.5;
    const frame: KitName = small ? theme.treeFeet[0] : theme.treeFeet[1];
    placeGround(frame, 'flower', gx, gy, small ? between(rng, 24, 32) : between(rng, 34, 46), rng() < 0.5);
  }
  for (let i = 0; i < 4; i++) {
    placeGround(theme.groundBit, 'flower', between(rng, left + 60, right - 60), between(rng, top + 60, bottom - 60), between(rng, 18, 24), rng() < 0.5);
  }

  // 5b. Landmarks laid straight on the ground, even on the road: a footbridge over the narrow spot.
  for (const o of theme.overlays ?? []) {
    out.push(make(o.frame, 'prop', LAYER.object, o.x, o.y, o.height / info(o.frame).h, { flipX: o.flipX ?? false, rotation: o.rotation ?? 0 }, o.y + 60));
  }

  // 6. The treehouse stays where the map says.
  out.push(make('treehouse', 'treehouse', LAYER.object, house.x, house.y, 230 / 512, { big: true }, house.y + 80));

  // 7. The margins: everything the screen shows past the board on wide or tall windows.
  // Added last, from the same stream, so the board itself is dressed exactly as it was.
  if (extent) {
    // Where the road ends, big trees close in around it so it runs into the woods.
    for (const { road, from, toward } of openEnds()) {
      const a = road.pointAt(from);
      const b = road.pointAt(toward);
      const len = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      const ux = (a[0] - b[0]) / len;
      const uy = (a[1] - b[1]) / len;
      for (const side of [-1, 0, 1]) {
        const along = ROAD_EXTENSION + 10 + (side === 0 ? 22 : 0);
        const x = a[0] + ux * along - uy * side * 52;
        const y = a[1] + uy * along + ux * side * 52 + 18;
        const species = pick(rng, theme.bigTrees);
        const d = make(species, 'tree', LAYER.object, x, y, between(rng, 250, 290) / info(species).h, { flipX: rng() < 0.5, big: true, tall: true });
        out.push(d);
        bigCrowns.push(d.clear[0]!);
        shadowFor(d);
      }
    }

    // Soft blotches past the ones the board already has.
    for (let gy = extent.top - bc; gy < extent.bottom + bc; gy += bc) {
      for (let gx = extent.left - bc; gx < extent.right + bc; gx += bc) {
        const x = gx + rng() * bc;
        const y = gy + rng() * bc;
        const size = between(rng, 320, 560);
        const dark = rng() < 0.55;
        const alpha = between(rng, 0.7, 1.3);
        const squash = between(rng, 0.6, 1);
        const covered = x >= left - 100 && x <= SHOP_X && y >= top - 100 && y <= bottom + 100;
        if (covered) continue;
        out.push(
          make('shadow', 'patch', LAYER.patch, x, y, size / 128,
            dark
              ? { tint: theme.blotch.dark, alpha: theme.blotch.darkAlpha * alpha, stretchY: squash }
              : { tint: theme.blotch.light, alpha: theme.blotch.lightAlpha * alpha, add: true, stretchY: squash }),
        );
      }
    }

    // A denser forest: a jittered grid of trees, then bushes in the gaps.
    const cell = 96;
    for (let gy = extent.top - 40; gy < extent.bottom + 120; gy += cell) {
      for (let gx = extent.left - 60; gx < extent.right + 60; gx += cell) {
        const x = gx + between(rng, -cell * 0.45, cell * 0.45);
        const y = gy + between(rng, -cell * 0.45, cell * 0.45);
        if (inPlay(x, y) || playGap(x, y) > 1400) continue;
        placeBig(tree(), 'tree', x, y, between(rng, 170, 290), 80, rng() < 0.5, true, 0.5, true);
      }
    }
    for (let gy = extent.top; gy < extent.bottom + 120; gy += 64) {
      for (let gx = extent.left - 40; gx < extent.right + 40; gx += 64) {
        if (rng() < 0.45) continue;
        const x = gx + between(rng, -26, 26);
        const y = gy + between(rng, -26, 26);
        if (inPlay(x, y)) continue;
        placeBig(pick(rng, theme.bushes), 'bush', x, y, between(rng, 46, 84), 28, rng() < 0.5, true, 0.45, true);
      }
    }

    // Small things at the feet of the trees: ferns, mushrooms, tufts and the odd flower.
    const lowFrames = theme.lowFrames;
    for (const crown of [...bigCrowns]) {
      if (rng() < 0.55 || inPlay(crown.x, crown.y)) continue;
      const frame = pick(rng, lowFrames);
      const i = info(frame);
      const h = between(rng, 26, 44);
      const x = crown.x + between(rng, -crown.r, crown.r);
      const y = crown.y + crown.r * between(rng, 1.1, 1.9);
      if (inPlay(x, y) || inWater(x, y, h) || roadDistance(x, y) < half + h + 8 || Math.hypot(x - house.x, y - house.y) < 140) continue;
      if (bigCrowns.some((o) => Math.hypot(o.x - x, o.y - y) < o.r * 0.7)) continue;
      out.push(make(frame, 'flower', LAYER.ground, x, y, h / i.h, { flipX: rng() < 0.5 }));
    }
  }

  return out
    .map((decor, index) => ({ decor, index }))
    .sort((a, b) => a.decor.depth - b.decor.depth || a.index - b.index)
    .map((entry) => entry.decor);
}
