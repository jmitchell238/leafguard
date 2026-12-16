import type Phaser from 'phaser';
import { SAFE_HEIGHT } from '../view/viewport';
import type { ViewRect } from '../view/viewport';

/** The panoramic title painting: 1792 x 768, drawn 1.5625 times bigger so it is 2800 x 1200 world units. */
export const WIDE_KEY = 'ui/title_wide';
export const WIDE_SKY = 'sky';
export const WIDE_GROUND = 'ground';
export const WIDE_PX = { w: 1792, h: 768 } as const;
export const WIDE_SCALE = SAFE_HEIGHT / WIDE_PX.h;
/** Fractions of the painting's width where the treehouse and its crown start and stop. */
export const TREEHOUSE_SPAN = { left: 0.105, right: 0.53 } as const;
/** How much of the painting is cut off the left on a 4:3 screen, so the signs have room on the right. */
const CUT_LEFT = 0.105;

export interface Backdrop {
  /** World x of the painting's left edge. */
  left: number;
  /** World x where the treehouse ends. Signs go to the right of it. */
  treehouseRight: number;
  /** Center of the open sky and meadow right of the treehouse. */
  signX: number;
  /** How big the wooden signs are drawn so they fit that space (1 = full size). */
  signScale: number;
  /** Width of the open space right of the treehouse. */
  room: number;
}

const IMAGE_WIDTH = WIDE_PX.w * WIDE_SCALE;
const SIGN_FULL_WIDTH = 470;

/** Pure: where the painting and the signs go for this screen. The painting covers the screen and the treehouse stays on the safe area. */
export function backdropFor(view: ViewRect): Backdrop {
  const left = Math.min(view.left, -CUT_LEFT * IMAGE_WIDTH);
  const treehouseRight = left + TREEHOUSE_SPAN.right * IMAGE_WIDTH;
  const room = view.right - treehouseRight;
  return {
    left,
    treehouseRight,
    signX: treehouseRight + room / 2,
    signScale: Math.max(0.7, Math.min(1.1, (room - 30) / SIGN_FULL_WIDTH)),
    room,
  };
}

/** Add the two thin strips the painting's top and bottom edge rows are stretched from. Safe to call again. */
export function cutBackdropFrames(textures: Phaser.Textures.TextureManager): void {
  if (!textures.exists(WIDE_KEY)) return;
  const texture = textures.get(WIDE_KEY);
  if (!texture.has(WIDE_SKY)) texture.add(WIDE_SKY, 0, 0, 0, WIDE_PX.w, 4);
  if (!texture.has(WIDE_GROUND)) texture.add(WIDE_GROUND, 0, 0, WIDE_PX.h - 4, WIDE_PX.w, 4);
}

/** Paint the backdrop over the whole visible rect. Depth 0. */
export function drawBackdrop(scene: Phaser.Scene, view: ViewRect): Backdrop {
  cutBackdropFrames(scene.textures);
  const back = backdropFor(view);
  scene.add.image(back.left, 0, WIDE_KEY, '__BASE').setOrigin(0, 0).setScale(WIDE_SCALE).setDepth(0);
  if (view.top < 0) {
    scene.add.image(back.left, 0, WIDE_KEY, WIDE_SKY).setOrigin(0, 1).setDisplaySize(IMAGE_WIDTH, -view.top + 2).setDepth(0);
  }
  if (view.bottom > SAFE_HEIGHT) {
    scene.add.image(back.left, SAFE_HEIGHT, WIDE_KEY, WIDE_GROUND).setOrigin(0, 0).setDisplaySize(IMAGE_WIDTH, view.bottom - SAFE_HEIGHT + 2).setDepth(0);
  }
  return back;
}
