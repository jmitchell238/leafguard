import type Phaser from 'phaser';
import type { MapDef } from '../../data/schema';
import type { World } from '../../sim/world';
import { canPlace } from '../../sim/systems/commands';
import { kitFrame } from '../art';
import { DEPTH_STRIDE, LAYER, ROAD_EXTENSION, dressMap, frameKey, kitSize, type Decor, type Extent } from '../map/dress';
import { MAX_VIEW_HEIGHT, MAX_VIEW_WIDTH, SAFE_CENTER } from './viewport';
import { MEADOW_THEME, type MapTheme } from '../map/themes';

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
/** Pixels of dirt band in the road picture (the grassy edges are on top of that). */
const ROAD_DIRT_PX = 128;

/** Maps pick their look here. A new map adds its theme to this table. */
const THEMES: Record<string, MapTheme> = { meadow: MEADOW_THEME };

/**
 * The meadow, dressed once and baked into one picture.
 * Grass, road, trees, rocks, flowers and the treehouse are stamped into a single texture,
 * so the iPad draws one image. Gloops and friends are sprites on top.
 */
export function drawBoard(scene: Phaser.Scene, world: World, map: MapDef): void {
  const theme = THEMES[map.id] ?? MEADOW_THEME;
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
      bake.stamp(kitFrame('grass'), undefined, (col + 0.5) * cell * k, (row + 0.5) * cell * k, {
        scale,
        originX: 0.5,
        originY: 0.5,
      });
    }
  }

  const decor = dressMap({ map, path: world.path, theme, canStand: standCheck(world), extent: ex });
  const roadDepth = LAYER.road * DEPTH_STRIDE;
  for (const d of decor) if (d.depth < roadDepth) stampDecor(bake, d, k, ex);
  stampRoad(scene, bake, world, map.trackWidth, k, ex);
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
function stampRoad(scene: Phaser.Scene, bake: Phaser.Textures.DynamicTexture, world: World, width: number, k: number, ex: Extent): void {
  const key = kitFrame('road');
  const picture = scene.textures.getFrame(key);
  const unit = width / ROAD_DIRT_PX;
  const pieceLength = picture.width * unit;
  const length = world.path.length;
  const sampleStep = 6;
  // The road runs on past both ends along their tangents, so it never stops in the open.
  const end = (from: number, toward: number): { x: number; y: number; dx: number; dy: number } => {
    const a = world.path.pointAt(from);
    const b = world.path.pointAt(toward);
    const len = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    return { x: a[0], y: a[1], dx: (a[0] - b[0]) / len, dy: (a[1] - b[1]) / len };
  };
  const tail = end(length, Math.max(0, length - 4));
  const head = end(0, Math.min(length, 4));
  const at = (distance: number): { x: number; y: number } => {
    if (distance < 0) return { x: head.x + head.dx * -distance, y: head.y + head.dy * -distance };
    if (distance <= length) {
      const p = world.path.pointAt(distance);
      return { x: p[0], y: p[1] };
    }
    const extra = distance - length;
    return { x: tail.x + tail.dx * extra, y: tail.y + tail.dy * extra };
  };
  for (let start = -ROAD_EXTENSION; start < length + ROAD_EXTENSION; start += pieceLength) {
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
