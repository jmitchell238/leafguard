import type Phaser from 'phaser';
import type { MapDef } from '../../data/schema';
import type { World } from '../../sim/world';
import { canPlace } from '../../sim/systems/commands';
import { kitFrame } from '../art';
import { DEPTH_STRIDE, LAYER, dressMap, frameKey, kitSize, type Decor } from '../map/dress';
import { MEADOW_THEME, type MapTheme } from '../map/themes';

/** The board is baked at 1.5 pixels per world unit: crisp on an iPad, one picture to draw. */
const BAKE = 1.5;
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
  const width = map.world.width;
  const height = map.world.height;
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

  const decor = dressMap({ map, path: world.path, theme, canStand: standCheck(world) });
  const roadDepth = LAYER.road * DEPTH_STRIDE;
  for (const d of decor) if (d.depth < roadDepth) stampDecor(bake, d, k);
  stampRoad(scene, bake, world, map.trackWidth, k);
  for (const d of decor) if (d.depth >= roadDepth) stampDecor(bake, d, k);
  bake.render();

  const image = scene.add.image(0, 0, BOARD_KEY);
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

function stampDecor(bake: Phaser.Textures.DynamicTexture, d: Decor, k: number): void {
  const size = kitSize(d.frame);
  const sx = d.scale * k * (d.flipX ? -1 : 1);
  bake.stamp(frameKey(d.frame, SHADOW_KEY), undefined, d.x * k, d.y * k, {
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
function stampRoad(scene: Phaser.Scene, bake: Phaser.Textures.DynamicTexture, world: World, width: number, k: number): void {
  const key = kitFrame('road');
  const picture = scene.textures.getFrame(key);
  const unit = width / ROAD_DIRT_PX;
  const pieceLength = picture.width * unit;
  const length = world.path.length;
  const sampleStep = 6;
  const tail = world.path.pointAt(length);
  const before = world.path.pointAt(Math.max(0, length - 4));
  const tx = tail[0] - before[0];
  const ty = tail[1] - before[1];
  const tl = Math.hypot(tx, ty) || 1;
  const at = (distance: number): { x: number; y: number } => {
    if (distance <= length) {
      const p = world.path.pointAt(distance);
      return { x: p[0], y: p[1] };
    }
    const extra = distance - length;
    return { x: tail[0] + (tx / tl) * extra, y: tail[1] + (ty / tl) * extra };
  };
  for (let start = 0; start < length; start += pieceLength) {
    const count = Math.max(2, Math.round(pieceLength / sampleStep) + 1);
    const points: { x: number; y: number }[] = [];
    for (let i = 0; i < count; i++) {
      const p = at(start + (i / (count - 1)) * pieceLength);
      points.push({ x: p.x / unit, y: p.y / unit });
    }
    const rope = scene.add.rope(0, 0, key, undefined, points);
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
