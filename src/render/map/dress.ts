import type { MapDef, Point } from '../../data/schema';
import kit from '../../../public/assets/kit.json';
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

export interface DressInput {
  map: MapDef;
  path: BakedPath;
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

interface Info {
  w: number;
  h: number;
  origin: Point;
  /** Solid mass circles in picture pixels. */
  mass: [number, number, number][];
}

const kitFrames = kit.frames as Record<string, { frame: { w: number; h: number } }>;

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
    if (isTree(frame)) {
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

  const accepts = (d: Decor): boolean => {
    if (canStand(d.x, d.y)) return false;
    if (d.x > SHOP_X || d.x < -120 || d.y > bottom + 140) return false;
    if (d.tall && d.y < TOP_BAR) return false;
    for (const c of d.clear) {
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
        Math.min(SHOP_X, d.x + width * 0.1),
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
  ): Decor | null => {
    const fh = info(frame).h;
    let h = height;
    while (h >= minHeight) {
      const d = make(frame, role, LAYER.object, x, y, h / fh, { flipX, big: true, tall });
      const crown = d.clear[0]!;
      const crowded =
        spread > 0 && bigCrowns.some((o) => Math.hypot(o.x - crown.x, o.y - crown.y) < spread * (o.r + crown.r));
      if (accepts(d) && !crowded) {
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
    if (nearBlocker(x, y, reach * 0.6)) return null;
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
    if (blocker.kind === 'tree') {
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
      const mushrooms = placeBig('mushrooms', 'prop', b.minX + w * between(rng, 0.1, 0.9), b.maxY + between(rng, 2, 12), between(rng, 30, 38), 20, rng() < 0.5, false);
      void mushrooms;
    } else if (blocker.kind === 'rock') {
      for (let i = 0; i < 3; i++) {
        const t = (i + 0.5) / 3;
        const x = b.minX + w * (0.12 + 0.76 * t) + between(rng, -8, 8);
        const y = cy + between(rng, -h * 0.05, h * 0.35);
        placeBig('stones', 'prop', x, y, i === 1 ? between(rng, 60, 74) : between(rng, 42, 56), 24, rng() < 0.5, false);
      }
      placeBig(pick(rng, theme.understory), 'bush', b.minX + w * between(rng, 0.05, 0.25), b.maxY + 6, between(rng, 40, 56), 24, rng() < 0.5, true);
      placeBig('grass_tuft', 'bush', b.minX + w * between(rng, 0.7, 0.95), b.maxY + 6, between(rng, 34, 46), 20, rng() < 0.5, true);
    } else {
      const s = Math.max((w + 24) / POND_VISIBLE.w, (h + 36) / POND_VISIBLE.h);
      out.push(make('pond', 'pond', LAYER.ground, cx, cy, s, { big: true }, cy));
      const a = (POND_VISIBLE.w * s) / 2;
      const bb = (POND_VISIBLE.h * s) / 2;
      // Lily pads float on the water.
      for (let i = 0; i < 3; i++) {
        const ang = rng() * Math.PI * 2;
        const rad = between(rng, 0.05, 0.5);
        const lh = between(rng, 24, 34);
        out.push(make('lilypad', 'water', LAYER.ground, cx + Math.cos(ang) * a * rad * 0.8, cy + Math.sin(ang) * bb * rad * 0.7, lh / info('lilypad').h, { flipX: rng() < 0.5 }, cy + 2 + i));
      }
      const around = 8;
      for (let i = 0; i < around; i++) {
        const angle = ((i + rng() * 0.8) / around) * Math.PI * 2;
        const x = cx + Math.cos(angle) * a * 0.92;
        const y = cy + Math.sin(angle) * bb * 0.84;
        const kind = i % 4;
        if (kind === 0) placeBig('stones', 'prop', x, y, between(rng, 30, 44), 18, rng() < 0.5, false);
        else if (kind === 1) placeBig('fern', 'bush', x, y + 8, between(rng, 40, 54), 24, rng() < 0.5, true);
        else if (kind === 2) placeBig('grass_tuft', 'bush', x, y + 6, between(rng, 34, 46), 20, rng() < 0.5, true);
        else placeBig('wildflowers', 'prop', x, y + 6, between(rng, 30, 40), 20, rng() < 0.5, false);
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
  dropProp('log', 54, 1);
  dropProp('stump', 50, 2);
  dropProp('fence', 60, 2);
  dropProp('signpost', 66, 1);

  // 5. Flower patches and clover, in clusters on open grass; mushrooms and ferns at tree feet.
  const centers: Point[] = [];
  for (let attempt = 0; attempt < 600 && centers.length < theme.flowerClusters; attempt++) {
    const x = between(rng, left + 40, right - 40);
    const y = between(rng, top + 40, bottom - 40);
    if (pathDistance(x, y) < half + 50) continue;
    if (nearBlocker(x, y, 30)) continue;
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
    const frame: KitName = rng() < 0.5 ? 'mushrooms' : 'fern';
    placeGround(frame, 'flower', gx, gy, frame === 'mushrooms' ? between(rng, 24, 32) : between(rng, 34, 46), rng() < 0.5);
  }
  for (let i = 0; i < 4; i++) {
    placeGround('stepping_stone', 'flower', between(rng, left + 60, right - 60), between(rng, top + 60, bottom - 60), between(rng, 18, 24), rng() < 0.5);
  }

  // 6. The treehouse stays where the map says.
  out.push(make('treehouse', 'treehouse', LAYER.object, house.x, house.y, 230 / 512, { big: true }, house.y + 80));

  return out
    .map((decor, index) => ({ decor, index }))
    .sort((a, b) => a.decor.depth - b.decor.depth || a.index - b.index)
    .map((entry) => entry.decor);
}
