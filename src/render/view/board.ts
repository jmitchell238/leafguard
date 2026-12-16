import type Phaser from 'phaser';
import type { MapDef } from '../../data/schema';
import type { World } from '../../sim/world';
import { canPlace } from '../../sim/systems/commands';
import { sceneryFrame } from '../art';
import { DEPTH_STRIDE, LAYER, dressMap, kitSize, type Decor } from '../map/dress';
import { MEADOW_THEME, type MapTheme } from '../map/themes';

/** The board is baked at 1.5 pixels per world unit: crisp on an iPad, one picture to draw. */
const BAKE = 1.5;
const BOARD_KEY = 'board/baked';
const SHADOW_KEY = 'decor/shadow';

/** Maps pick their look here. A new map adds its theme to this table. */
const THEMES: Record<string, MapTheme> = { meadow: MEADOW_THEME };

/**
 * The meadow, dressed once and baked into one picture.
 * Grass, road, trees, rocks, pebbles and the treehouse are stamped into a single texture,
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

  // Grass: mirrored copies of one tileable picture, so the repeat is hard to spot.
  const grassSeed = theme.seed ^ 0x5bd1e995;
  const cell = theme.grassCell;
  for (let row = 0; row * cell < height; row++) {
    for (let col = 0; col * cell < width; col++) {
      const bits = hash(col, row, grassSeed);
      const scale = ((cell + 2) / 512) * k;
      bake.stamp(sceneryFrame('grass'), undefined, (col + 0.5) * cell * k, (row + 0.5) * cell * k, {
        scaleX: bits & 1 ? -scale : scale,
        scaleY: bits & 2 ? -scale : scale,
        originX: 0.5,
        originY: 0.5,
      });
    }
  }

  const decor = dressMap({ map, path: world.path, theme, canStand: standCheck(world) });
  const roadDepth = LAYER.road * DEPTH_STRIDE;
  for (const d of decor) if (d.depth < roadDepth) stampDecor(bake, d, k);
  stampRoad(bake, world, map.trackWidth, theme, k);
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

function hash(a: number, b: number, seed: number): number {
  let h = (Math.imul(a + 1, 374761393) + Math.imul(b + 1, 668265263) + seed) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** A spot where the smallest friend could stand, ignoring friends already placed. */
function standCheck(world: World): (x: number, y: number) => boolean {
  const smallest = [...world.towersById.values()].reduce((a, b) => (b.footprint < a.footprint ? b : a));
  const bare = Object.create(world, { towers: { value: [] } }) as World;
  return (x, y) => canPlace(bare, smallest, x, y);
}

function stampDecor(bake: Phaser.Textures.DynamicTexture, d: Decor, k: number): void {
  const key = d.frame === 'shadow' ? SHADOW_KEY : sceneryFrame(d.frame);
  const size = kitSize(d.frame);
  const sx = d.scale * k * (d.flipX ? -1 : 1);
  bake.stamp(key, undefined, d.x * k, d.y * k, {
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

/** The road: textured strips laid end to end along the baked path. */
function stampRoad(bake: Phaser.Textures.DynamicTexture, world: World, width: number, theme: MapTheme, k: number): void {
  const length = world.path.length;
  const step = 16;
  const tile = 0.4;
  for (let distance = 0; distance <= length; distance += step) {
    const here = world.path.pointAt(distance);
    const next = world.path.pointAt(Math.min(length, distance + step));
    const span = Math.hypot(next[0] - here[0], next[1] - here[1]) + 8;
    bake.repeat(
      sceneryFrame('road'),
      undefined,
      ((here[0] + next[0]) / 2) * k,
      ((here[1] + next[1]) / 2) * k,
      Math.max(span, 8) * k,
      width * k,
      {
        rotation: Math.atan2(next[1] - here[1], next[0] - here[0]),
        originX: 0.5,
        originY: 0.5,
        tint: theme.roadTint,
        tileScaleX: tile * k,
        tileScaleY: tile * k,
        tilePositionX: distance / tile,
      },
    );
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
