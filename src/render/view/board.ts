import type Phaser from 'phaser';
import type { MapDef } from '../../data/schema';
import type { World } from '../../sim/world';
import { canPlace } from '../../sim/systems/commands';
import { kitFrame } from '../art';
import { DEPTH_STRIDE, LAYER, ROAD_EXTENSION, dressMap, frameKey, kitSize, offBoardEnds, type Decor, type Extent } from '../map/dress';
import { roadRanges } from '../map/junctions';
import { MAX_VIEW_HEIGHT, MAX_VIEW_WIDTH, SAFE_CENTER } from './viewport';
import { AUTUMN_THEME, MEADOW_THEME, POND_THEME, SNOW_THEME, type MapTheme } from '../map/themes';

/**
 * The board is baked once, big enough for the widest (21:9) and tallest (square) screen we show,
 * so turning or resizing the window never needs another bake. 1.4 pixels per world unit keeps the long side
 * at 3920 pixels, under the 4096 limit of older iPads.
 */
const BAKE = 1.4;
export const BOARD_EXTENT: Extent = {
  left: SAFE_CENTER.x - MAX_VIEW_WIDTH / 2,
  top: SAFE_CENTER.y - MAX_VIEW_HEIGHT / 2,
  right: SAFE_CENTER.x + MAX_VIEW_WIDTH / 2,
  bottom: SAFE_CENTER.y + MAX_VIEW_HEIGHT / 2,
};
const BOARD_KEY = 'board/baked';
const SHADOW_KEY = 'decor/shadow';
/** Maps pick their look here, by the "theme" field of the map file. A new theme adds itself to this table. */
const THEMES: Record<string, MapTheme> = { meadow: MEADOW_THEME, autumn: AUTUMN_THEME, pond: POND_THEME, snow: SNOW_THEME };

/**
 * The meadow, dressed once and baked into one picture.
 * Grass, road, trees, rocks, flowers and the treehouse are stamped into a single texture,
 * so the iPad draws one image. Gloops and friends are sprites on top.
 */
export function drawBoard(scene: Phaser.Scene, world: World, map: MapDef): void {
  const theme = THEMES[(map as { theme?: string }).theme ?? map.id] ?? MEADOW_THEME;
  ensureShadowTexture(scene);
  const ex = BOARD_EXTENT;
  const width = ex.right - ex.left;
  const height = ex.bottom - ex.top;
  const k = BAKE;

  if (scene.textures.exists(BOARD_KEY)) scene.textures.remove(BOARD_KEY);
  const bake = scene.textures.addDynamicTexture(BOARD_KEY, Math.round(width * k), Math.round(height * k));
  if (!bake) throw new Error('board: could not make the baked board texture');

  // Grass: one seamless lawn picture, repeated. Tiny overlap hides seams.
  const cell = theme.grassCell;
  for (let row = 0; row * cell < height; row++) {
    for (let col = 0; col * cell < width; col++) {
      const scale = ((cell + 1.5) / 1024) * k;
      bake.stamp(kitFrame(theme.ground), undefined, (col + 0.5) * cell * k, (row + 0.5) * cell * k, {
        scale,
        originX: 0.5,
        originY: 0.5,
      });
    }
  }

  const decor = dressMap({ map, path: world.path, paths: world.paths, theme, canStand: standCheck(world), extent: ex });
  const roadDepth = LAYER.road * DEPTH_STRIDE;
  for (const d of decor) if (d.depth < roadDepth) stampDecor(bake, d, k, ex);
  stampRoad(scene, bake, world, map, k, ex, theme);
  stampJunctions(scene, bake, world, map, k, ex, theme);
  for (const d of decor) if (d.depth >= roadDepth) stampDecor(bake, d, k, ex);
  bake.render();

  const image = scene.add.image(ex.left, ex.top, BOARD_KEY);
  image.setOrigin(0, 0);
  image.setScale(1 / k);
  image.setDepth(0);
  scene.events.once('shutdown', () => {
    if (scene.textures.exists(BOARD_KEY)) scene.textures.remove(BOARD_KEY);
  });
}

/** A spot where the smallest friend could stand, ignoring friends already placed. */
function standCheck(world: World): (x: number, y: number) => boolean {
  const smallest = [...world.towersById.values()].reduce((a, b) => (b.footprint < a.footprint ? b : a));
  const bare = Object.create(world, { towers: { value: [] } }) as World;
  return (x, y) => canPlace(bare, smallest, x, y);
}

function stampDecor(bake: Phaser.Textures.DynamicTexture, d: Decor, k: number, ex: Extent): void {
  const size = kitSize(d.frame);
  const sx = d.scale * k * (d.flipX ? -1 : 1);
  bake.stamp(frameKey(d.frame, SHADOW_KEY), undefined, (d.x - ex.left) * k, (d.y - ex.top) * k, {
    scaleX: sx,
    scaleY: d.scale * k * d.stretchY,
    rotation: d.rotation,
    tint: d.tint,
    alpha: d.alpha,
    originX: size.origin[0] / size.w,
    originY: size.origin[1] / size.h,
    blendMode: d.add ? 1 : 0,
  });
}

/**
 * The road: the footpath picture bent along the baked path with a Rope.
 * The strip is cut into pieces as long as the picture, so it never stretches.
 * The dirt band in the picture is DIRT_PX pixels tall and becomes trackWidth world units.
 */
function stampRoad(
  scene: Phaser.Scene,
  bake: Phaser.Textures.DynamicTexture,
  world: World,
  map: MapDef,
  k: number,
  ex: Extent,
  theme: MapTheme,
): void {
  const key = kitFrame(theme.road);
  const picture = scene.textures.getFrame(key);
  const width = map.trackWidth;
  const unit = width / theme.roadDirtPx;
  const pieceLength = picture.width * unit;
  const sampleStep = 6;
  const { ranges } = roadRanges(world.paths);
  for (const range of ranges) {
    const road = world.paths[range.path]!;
    const length = road.length;
    const open = offBoardEnds(map, road);
    // The road runs on past an end that leaves the board, along its tangent, so it never stops in the open.
    const before = open.head && range.start <= 0 ? ROAD_EXTENSION : 0;
    const after = open.tail && range.end >= length ? ROAD_EXTENSION : 0;
    const end = (from: number, toward: number): { x: number; y: number; dx: number; dy: number } => {
      const a = road.pointAt(from);
      const b = road.pointAt(toward);
      const len = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      return { x: a[0], y: a[1], dx: (a[0] - b[0]) / len, dy: (a[1] - b[1]) / len };
    };
    const tail = end(length, Math.max(0, length - 4));
    const head = end(0, Math.min(length, 4));
    const at = (distance: number): { x: number; y: number } => {
      // A stretch stops where it stops: past its ends it stays put (the shared road is drawn by another).
      if (distance < range.start - before) distance = range.start - before;
      if (distance > range.end + after) distance = range.end + after;
      if (distance < 0) {
        if (before === 0) distance = 0;
        else return { x: head.x + head.dx * -distance, y: head.y + head.dy * -distance };
      }
      if (distance > length) {
        if (after === 0) distance = length;
        else return { x: tail.x + tail.dx * (distance - length), y: tail.y + tail.dy * (distance - length) };
      }
      const p = road.pointAt(distance);
      return { x: p[0], y: p[1] };
    };
    for (let start = range.start - before; start < range.end + after; start += pieceLength) {
      const count = Math.max(2, Math.round(pieceLength / sampleStep) + 1);
      const points: { x: number; y: number }[] = [];
      for (let i = 0; i < count; i++) {
        const p = at(start + (i / (count - 1)) * pieceLength);
        points.push({ x: p.x / unit, y: p.y / unit });
      }
      const rope = scene.add.rope(-ex.left * k, -ex.top * k, key, undefined, points);
      rope.setScale(unit * k);
      bake.draw(rope);
      bake.render();
      rope.destroy();
    }
  }
}

/**
 * Where one road leaves or joins another (a fork, two entrances merging) a feathered round patch of clean dirt, cut from
 * the middle of the road picture, is laid over the join so the roads' grassy (or snowy) edges do not show inside it.
 */
function stampJunctions(
  scene: Phaser.Scene,
  bake: Phaser.Textures.DynamicTexture,
  world: World,
  map: MapDef,
  k: number,
  ex: Extent,
  theme: MapTheme,
): void {
  const crossings = roadRanges(world.paths).junctions;
  if (crossings.length === 0) return;
  const key = ensurePlazaTexture(scene, theme);
  if (!key) return;
  const unit = map.trackWidth / theme.roadDirtPx;
  for (const c of crossings) {
    bake.stamp(key, undefined, (c.x - ex.left) * k, (c.y - ex.top) * k, {
      scale: unit * k,
      originX: 0.5,
      originY: 0.5,
      rotation: c.angle,
    });
  }
}

/** Plaza size in dirt-band heights: wide enough to cover the other road's edge banks where it crosses at a slant. */
const PLAZA_SIZE = 2.1;

function ensurePlazaTexture(scene: Phaser.Scene, theme: MapTheme): string | null {
  const key = `decor/plaza_${theme.road}`;
  if (scene.textures.exists(key)) return key;
  const frame = scene.textures.getFrame(kitFrame(theme.road));
  const source = frame.source.image as CanvasImageSource;
  const band = theme.roadDirtPx;
  const size = Math.round(band * PLAZA_SIZE);
  const texture = scene.textures.createCanvas(key, size, size);
  if (!texture) return null;
  const ctx = texture.getContext();
  // Dirt only: the middle rows of the strip, twice (the second turned over so the join is seamless).
  const strip = band * 0.7;
  const sy = frame.cutY + (frame.cutHeight - strip) / 2;
  const sx = frame.cutX + frame.cutWidth * 0.31;
  const sw = Math.min(frame.cutWidth * 0.6, size);
  for (let x = 0; x < size; x += sw - 2) {
    ctx.drawImage(source, sx, sy, sw, strip, x, size / 2 - strip, sw, strip);
    ctx.save();
    ctx.translate(0, size);
    ctx.scale(1, -1);
    ctx.drawImage(source, sx, sy, sw, strip, x, size / 2 - strip, sw, strip);
    ctx.restore();
  }
  // Feather the rim.
  ctx.globalCompositeOperation = 'destination-in';
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(0,0,0,1)');
  gradient.addColorStop(0.72, 'rgba(0,0,0,1)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
  texture.refresh();
  return key;
}

/** The one generated texture: a soft round shadow, dark in the middle and clear at the rim. */
function ensureShadowTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(SHADOW_KEY)) return;
  const texture = scene.textures.createCanvas(SHADOW_KEY, 128, 128);
  if (!texture) return;
  const ctx = texture.getContext();
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(24,40,12,1)');
  gradient.addColorStop(0.45, 'rgba(24,40,12,0.7)');
  gradient.addColorStop(1, 'rgba(24,40,12,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  texture.refresh();
}
