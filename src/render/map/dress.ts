import type { MapDef, Point } from '../../data/schema';
import { circleTouchesPolygon } from '../../sim/geometry';
import type { BakedPath } from '../../sim/path';
import { mulberry32 } from '../../sim/rng';
import type { SceneryName } from '../art';
import type { MapTheme } from './themes';

/**
 * The map dresser. Pure: no Phaser, no Math.random.
 * Given the map, its baked path, a theme and a seed, it returns a list of
 * pictures to stamp. The board draws them once into one texture.
 */

export type DecorFrame = SceneryName | 'shadow';
export type DecorRole =
  | 'patch'
  | 'pathShadow'
  | 'wear'
  | 'edge'
  | 'shadow'
  | 'tree'
  | 'bush'
  | 'rock'
  | 'pond'
  | 'pebble'
  | 'treehouse';

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export interface Decor {
  frame: DecorFrame;
  /** Where the picture's anchor (its origin) lands. Trees: the foot of the trunk. */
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
  /** Add light instead of covering (for light patches). */
  add: boolean;
  /** Draw order: lower first. Layer first, then y. */
  depth: number;
  role: DecorRole;
  /** Trees, bushes, rocks, ponds and the treehouse. */
  big: boolean;
  /** Reaches up (trees, bushes): kept out of the top bar. */
  tall: boolean;
  /** The picture's solid mass, as circles in world units. */
  clear: Circle[];
}

export interface DressInput {
  map: MapDef;
  path: BakedPath;
  theme: MapTheme;
  /** True when a friend may stand here. Big decor never sits on such a spot. */
  canStand: (x: number, y: number) => boolean;
}

export const LAYER = {
  patch: 0,
  pathShadow: 1,
  wear: 2,
  road: 3,
  edge: 4,
  shadow: 5,
  object: 6,
} as const;
export const DEPTH_STRIDE = 2000;

/** The counter strip across the top and the shop strip on the right. */
export const TOP_BAR = 100;
export const SHOP_X = 1360;
/** Crowns may tuck this far up under the counter bar. */
const TOP_TUCK = 56;

interface Kit {
  w: number;
  h: number;
  origin: Point;
  /** Solid mass circles in picture pixels. */
  mass: [number, number, number][];
}

const KIT: Record<DecorFrame, Kit> = {
  grass: { w: 512, h: 512, origin: [256, 256], mass: [] },
  dirt: { w: 256, h: 256, origin: [128, 130], mass: [] },
  road: { w: 512, h: 512, origin: [256, 256], mass: [] },
  tree: {
    w: 512,
    h: 512,
    origin: [256, 462],
    mass: [
      [256, 215, 160],
      [256, 450, 34],
    ],
  },
  pond: { w: 720, h: 405, origin: [360, 205], mass: [[360, 205, 118]] },
  rock: {
    w: 512,
    h: 512,
    origin: [256, 385],
    mass: [
      [256, 275, 120],
      [256, 375, 60],
    ],
  },
  treehouse: { w: 512, h: 512, origin: [256, 256], mass: [[256, 255, 130]] },
  bush: { w: 358, h: 304, origin: [179, 250], mass: [[179, 150, 140]] },
  pebble_a: { w: 179, h: 134, origin: [90, 118], mass: [[90, 70, 68]] },
  pebble_b: { w: 176, h: 136, origin: [88, 120], mass: [[88, 70, 66]] },
  patch: { w: 512, h: 512, origin: [256, 256], mass: [] },
  shadow: { w: 128, h: 128, origin: [64, 64], mass: [] },
};

/** Visible size of the pond picture in pixels (the rest is empty margin). */
const POND_VISIBLE = { w: 404, h: 236 };
/** The painted tree's visible crown height in pixels. */
export const TREE_VISIBLE_H = 419;

export function kitSize(frame: DecorFrame): { w: number; h: number; origin: Point } {
  const kit = KIT[frame];
  return { w: kit.w, h: kit.h, origin: kit.origin };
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

export function dressMap(input: DressInput): Decor[] {
  const { map, path, theme, canStand } = input;
  const rng = mulberry32(theme.seed);
  const out: Decor[] = [];
  const half = map.trackWidth / 2;
  const area = map.playArea;
  const left = area.x;
  const right = Math.min(area.x + area.width, SHOP_X);
  const top = area.y;
  const bottom = area.y + area.height;
  const house = { x: map.treehouse.x + 70, y: map.treehouse.y - 70 };

  // The path as a fine polyline, for fast distance checks and for walking along it.
  const line: Point[] = [];
  for (let d = 0; d <= path.length; d += 4) line.push(path.pointAt(d));
  line.push(path.pointAt(path.length));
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

  const make = (
    frame: DecorFrame,
    role: DecorRole,
    layer: number,
    x: number,
    y: number,
    scale: number,
    extra: Partial<Pick<Decor, 'flipX' | 'rotation' | 'tint' | 'alpha' | 'add' | 'stretchY' | 'big' | 'tall'>> = {},
    sortY: number = y,
  ): Decor => {
    const kit = KIT[frame];
    const flipX = extra.flipX ?? false;
    const clear: Circle[] = kit.mass.map(([cx, cy, r]) => ({
      x: x + (flipX ? -1 : 1) * (cx - kit.origin[0]) * scale,
      y: y + (cy - kit.origin[1]) * scale,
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

  const accepts = (d: Decor): boolean => {
    if (canStand(d.x, d.y)) return false;
    if (d.x > SHOP_X || d.x < -120 || d.y > bottom + 140) return false;
    if (d.tall && d.y < TOP_BAR) return false;
    for (const c of d.clear) {
      if (c.x + c.r > SHOP_X + 40) return false;
      if (d.tall && c.y - c.r < TOP_BAR - TOP_TUCK && c === d.clear[0]) return false;
      if (pathDistance(c.x, c.y) < c.r + half + theme.pathMargin) return false;
      if (Math.hypot(c.x - house.x, c.y - house.y) < c.r + 120) return false;
    }
    return true;
  };

  const bigCrowns: Circle[] = [];

  /** Put a big picture down, shrinking it until it clears the path, the bars and the treehouse. */
  const placeBig = (
    frame: SceneryName,
    role: DecorRole,
    x: number,
    y: number,
    scale: number,
    minScale: number,
    extra: Partial<Pick<Decor, 'flipX' | 'tint' | 'rotation'>>,
    tall: boolean,
    spread = 0,
  ): Decor | null => {
    let s = scale;
    while (s >= minScale) {
      const d = make(frame, role, LAYER.object, x, y, s, { ...extra, big: true, tall });
      const crown = d.clear[0]!;
      const crowded =
        spread > 0 && bigCrowns.some((o) => Math.hypot(o.x - crown.x, o.y - crown.y) < spread * (o.r + crown.r));
      if (accepts(d) && !crowded) {
        out.push(d);
        bigCrowns.push(crown);
        // Soft shadow on the ground, toward the lower right (the sun is upper left).
        const reach = crown.r;
        const widen = frame === 'tree' ? 1.9 : frame === 'bush' ? 2 : 2.5;
        out.push(
          make(
            'shadow',
            'shadow',
            LAYER.shadow,
            x + reach * 0.2,
            y + (frame === 'tree' ? -2 : 0),
            (reach * widen) / 128,
            { stretchY: 0.36, alpha: frame === 'tree' ? 0.42 : 0.5 },
            y - 1,
          ),
        );
        return d;
      }
      s *= 0.9;
    }
    return null;
  };

  const leaf = (): number => pick(rng, theme.leafTints);

  // 1. Soft blotches on the grass, dark and light, to break up the repeat.
  const pc = theme.patches.cell;
  for (let gy = top - pc; gy < bottom + pc; gy += pc) {
    for (let gx = left - pc; gx < right + pc; gx += pc) {
      const x = gx + rng() * pc;
      const y = gy + rng() * pc;
      const size = between(rng, 300, 520);
      const dark = rng() < 0.55;
      const spin = rng() * Math.PI * 2;
      if (x > SHOP_X || y > bottom + 100 || y < top - 100 || x < left - 100) continue;
      out.push(
        make(
          theme.frames.patch,
          'patch',
          LAYER.patch,
          x,
          y,
          size / 512,
          dark
            ? { tint: theme.patches.dark, alpha: theme.patches.darkAlpha * between(rng, 0.7, 1.2), rotation: spin }
            : { tint: theme.patches.light, alpha: theme.patches.lightAlpha * between(rng, 0.7, 1.2), rotation: spin, add: true },
        ),
      );
    }
  }

  // 2. The worn edge of the road and its shadow, then bits of dirt on top of the road's rim.
  const length = path.length;
  const slideAlong = (distance: number): { x: number; y: number; nx: number; ny: number } => {
    const a = path.pointAt(Math.max(0, distance - 3));
    const b = path.pointAt(Math.min(length, distance + 3));
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const p = path.pointAt(distance);
    return { x: p[0], y: p[1], nx: -dy / len, ny: dx / len };
  };
  const dirtScale = (diameter: number): number => diameter / 209;
  for (let d = 0; d <= length; d += 15) {
    const p = slideAlong(d);
    out.push(
      make('shadow', 'pathShadow', LAYER.pathShadow, p.x + 4, p.y + 7, (map.trackWidth + 46) / 128, {
        alpha: 0.08,
        stretchY: 1,
      }),
    );
  }
  for (let d = 0; d <= length; d += 11) {
    const p = slideAlong(d);
    const side = rng() < 0.5 ? -1 : 1;
    const out1 = half + between(rng, -4, 13);
    out.push(
      make(
        theme.frames.dirt,
        'wear',
        LAYER.wear,
        p.x + p.nx * side * out1,
        p.y + p.ny * side * out1,
        dirtScale(between(rng, 30, 62)),
        { tint: theme.wear.tint, alpha: between(rng, 0.05, 0.11), rotation: rng() * 6.28, flipX: rng() < 0.5 },
      ),
    );
  }
  for (let d = 0; d <= length; d += 7) {
    const p = slideAlong(d);
    for (const side of [-1, 1]) {
      const reach = half - 3 + between(rng, -3, 7);
      const x = p.x + p.nx * side * reach;
      const y = p.y + p.ny * side * reach;
      if (rng() < 0.3) {
        out.push(
          make(theme.frames.dirt, 'edge', LAYER.edge, x, y, dirtScale(between(rng, 8, 18)), {
            tint: rng() < 0.5 ? theme.wear.tint : theme.wear.edgeTint,
            alpha: between(rng, 0.12, 0.28),
            rotation: rng() * 6.28,
            flipX: rng() < 0.5,
          }),
        );
      }
      if (rng() < 0.06) {
        const o = half + between(rng, 4, 16);
        out.push(
          make(theme.frames.dirt, 'edge', LAYER.edge, p.x + p.nx * side * o, p.y + p.ny * side * o, dirtScale(between(rng, 6, 15)), {
            tint: theme.wear.speck,
            alpha: between(rng, 0.1, 0.2),
            rotation: rng() * 6.28,
          }),
        );
      }
      if (rng() < 0.035) {
        const o = half + between(rng, 7, 20);
        const sc = between(rng, 0.045, 0.09);
        const px = p.x + p.nx * side * o;
        const py = p.y + p.ny * side * o;
        const frame = pick(rng, theme.frames.pebbles);
        out.push(
          make('shadow', 'shadow', LAYER.edge, px + 2, py + 2, (sc * 179) / 128, { alpha: 0.3, stretchY: 0.45 }, py - 0.5),
          make(frame, 'pebble', LAYER.edge, px, py, sc, { rotation: between(rng, -0.4, 0.4), flipX: rng() < 0.5 }),
        );
      }
    }
    if (rng() < 0.12) {
      // A dark worn spot in the middle of the road.
      const o = between(rng, -0.3, 0.3) * map.trackWidth;
      out.push(
        make(theme.frames.dirt, 'edge', LAYER.edge, p.x + p.nx * o, p.y + p.ny * o, dirtScale(between(rng, 5, 12)), {
          tint: theme.wear.speck,
          alpha: between(rng, 0.12, 0.26),
        }),
      );
    }
  }

  // 3. Each blocker becomes a little scene.
  for (const blocker of map.blockers) {
    const b = bounds(blocker.polygon);
    const w = b.maxX - b.minX;
    const h = b.maxY - b.minY;
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    if (blocker.kind === 'tree') {
      const count = w >= 200 ? 3 : 2;
      const mainSlot = Math.floor(rng() * count);
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const x = b.minX + w * (0.16 + 0.68 * t) + between(rng, -w * 0.05, w * 0.05);
        const y = b.maxY - 4 - rng() * Math.min(h * 0.45, 44);
        const big = i === mainSlot;
        placeBig(theme.frames.tree, 'tree', x, y, big ? between(rng, 0.46, 0.54) : between(rng, 0.3, 0.4), 0.16, { flipX: rng() < 0.5, tint: leaf() }, true);
      }
      for (let i = 0; i < 2; i++) {
        placeBig(theme.frames.bush, 'bush', b.minX + w * between(rng, 0.05, 0.95), b.maxY + between(rng, 0, 12), between(rng, 0.18, 0.26), 0.1, { flipX: rng() < 0.5, tint: leaf() }, true);
      }
    } else if (blocker.kind === 'rock') {
      const count = 3;
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const x = b.minX + w * (0.12 + 0.76 * t) + between(rng, -8, 8);
        const y = cy + between(rng, -h * 0.1, h * 0.35);
        const frame = i === 1 ? theme.frames.rock : pick(rng, theme.frames.pebbles);
        const base = frame === theme.frames.rock ? between(rng, 0.24, 0.3) : between(rng, 0.2, 0.28);
        placeBig(frame, 'rock', x, y, base, 0.08, { flipX: rng() < 0.5 }, false);
      }
      placeBig(theme.frames.bush, 'bush', b.minX + w * between(rng, 0.05, 0.2), b.maxY + 6, between(rng, 0.14, 0.2), 0.08, { flipX: rng() < 0.5, tint: leaf() }, true);
    } else {
      const s = Math.max((w + 24) / POND_VISIBLE.w, (h + 36) / POND_VISIBLE.h);
      out.push(make(theme.frames.pond, 'pond', LAYER.object, cx, cy, s, { big: true }, cy - 40));
      const a = (POND_VISIBLE.w * s) / 2;
      const bb = (POND_VISIBLE.h * s) / 2;
      const around = 7;
      for (let i = 0; i < around; i++) {
        const angle = ((i + rng() * 0.8) / around) * Math.PI * 2;
        const x = cx + Math.cos(angle) * a * 0.9;
        const y = cy + Math.sin(angle) * bb * 0.82;
        const frame = pick(rng, theme.frames.pebbles);
        if (i % 3 === 2) {
          placeBig(theme.frames.bush, 'bush', x, y + 8, between(rng, 0.12, 0.17), 0.08, { flipX: rng() < 0.5, tint: leaf() }, true);
        } else {
          placeBig(frame, 'rock', x, y, between(rng, 0.11, 0.2), 0.06, { flipX: rng() < 0.5 }, false);
        }
      }
    }
  }

  // 4. The tree line: crowns peek in from the edges of the board.
  const tryEdge = (x: number, y: number, treesOk: boolean): number => {
    // Returns how far to move along the edge before the next one.
    if (treesOk) {
      const s = between(rng, 0.42, 0.6);
      const tree = placeBig(theme.frames.tree, 'tree', x, y, s, 0.2, { flipX: rng() < 0.5, tint: leaf() }, true, 0.95);
      if (tree) return tree.clear[0]!.r * between(rng, 1.15, 1.5);
    }
    const bushScale = between(rng, 0.3, 0.46);
    const bush = placeBig(theme.frames.bush, 'bush', x, y, bushScale, 0.1, { flipX: rng() < 0.5, tint: leaf() }, true, 0.7);
    if (bush) return bush.clear[0]!.r * between(rng, 1.0, 1.4);
    return 40;
  };

  for (let row = 0; row < 2; row++) {
    const outward = row * 46;
    // Left edge
    for (let y = top + 10; y < bottom + 20; ) {
      y += tryEdge(between(rng, -34, 12) - outward * 0.6, y + between(rng, -6, 6), true) * 0.9 + 6;
    }
    // Bottom edge
    for (let x = left - 20; x < right + 10; ) {
      x += tryEdge(x + between(rng, -6, 6), bottom - 24 + between(rng, 6, 26) + outward * 0.4, true) * 0.9 + 6;
    }
    // Right edge, just left of the shop strip
    for (let y = top + 10; y < bottom + 20; ) {
      y += tryEdge(right - 14 - between(rng, 0, 20) - outward * 0.2, y + between(rng, -6, 6), true) * 0.9 + 6;
    }
    // Top edge: only low bushes, the counter bar hides the rest.
    if (row === 0) {
      for (let x = left; x < right; ) {
        x += tryEdge(x + between(rng, -6, 6), top + 8 + between(rng, 0, 12), false) * 0.9 + 6;
      }
    }
  }

  // 5. Loose pebbles on free grass, spaced so they look scattered, not gridded.
  const pebbles: Point[] = [];
  const spacing = theme.pebbleSpacing;
  for (let attempt = 0; attempt < theme.pebbleCount * 14 && pebbles.length < theme.pebbleCount; attempt++) {
    const x = between(rng, left + 8, right - 8);
    const y = between(rng, top + 8, bottom - 8);
    if (pathDistance(x, y) < half + 22) continue;
    if (nearBlocker(x, y, 14)) continue;
    if (Math.hypot(x - house.x, y - house.y) < 130) continue;
    if (pebbles.some((q) => Math.hypot(q[0] - x, q[1] - y) < spacing)) continue;
    pebbles.push([x, y]);
    const group = rng() < 0.45 ? 2 + Math.floor(rng() * 2) : 1;
    for (let g = 0; g < group; g++) {
      const gx = x + (g === 0 ? 0 : between(rng, -16, 16));
      const gy = y + (g === 0 ? 0 : between(rng, -10, 10));
      if (g > 0 && (pathDistance(gx, gy) < half + 14 || nearBlocker(gx, gy, 8))) continue;
      const sc = g === 0 ? between(rng, 0.085, 0.15) : between(rng, 0.05, 0.09);
      out.push(
        make('shadow', 'shadow', LAYER.edge, gx + 2, gy + 3, (sc * 179) / 128, { alpha: 0.32, stretchY: 0.45 }, gy - 0.5),
        make(pick(rng, theme.frames.pebbles), 'pebble', LAYER.edge, gx, gy, sc, {
          rotation: between(rng, -0.5, 0.5),
          flipX: rng() < 0.5,
        }),
      );
    }
  }

  // Pebbles gather around trees and rocks, not out on the open grass.
  for (const d of out.filter((o) => o.role === 'tree' || o.role === 'rock')) {
    if (rng() < 0.5) continue;
    for (let g = 0; g < 2; g++) {
      const gx = d.x + between(rng, -34, 34);
      const gy = d.y + between(rng, 2, 16);
      if (pathDistance(gx, gy) < half + 14 || nearBlocker(gx, gy, 0) && d.role === 'rock') continue;
      const sc = between(rng, 0.05, 0.1);
      out.push(
        make('shadow', 'shadow', LAYER.edge, gx + 2, gy + 3, (sc * 179) / 128, { alpha: 0.32, stretchY: 0.45 }, gy - 0.5),
        make(pick(rng, theme.frames.pebbles), 'pebble', LAYER.edge, gx, gy, sc, { rotation: between(rng, -0.5, 0.5), flipX: rng() < 0.5 }),
      );
    }
  }

  // 6. The treehouse stays where the map says.
  out.push(make('treehouse', 'treehouse', LAYER.object, house.x, house.y, 230 / 512, { big: true }, house.y + 80));

  // Stable order: layer, then y. Ties keep the order they were made in.
  return out
    .map((decor, index) => ({ decor, index }))
    .sort((a, b) => a.decor.depth - b.decor.depth || a.index - b.index)
    .map((entry) => entry.decor);
}
