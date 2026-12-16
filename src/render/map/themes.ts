import type { SceneryName } from '../art';

/**
 * How one map looks. A new map is its JSON path plus one of these.
 * Visual only: no gameplay numbers live here (those stay in data/).
 */
export interface MapTheme {
  /** Same seed, same meadow, every time. */
  seed: number;
  /** World units covered by one grass picture. Cells are mirrored at random so the tiling does not show. */
  grassCell: number;
  frames: {
    tree: SceneryName;
    bush: SceneryName;
    rock: SceneryName;
    pebbles: readonly SceneryName[];
    pond: SceneryName;
    dirt: SceneryName;
    patch: SceneryName;
  };
  /** Leaf colors. Multiplied onto the painted tree, so keep them close to white. */
  leafTints: readonly number[];
  /** Soft dark and light blotches on the grass. */
  patches: { cell: number; dark: number; light: number; darkAlpha: number; lightAlpha: number };
  /** Spacing between loose pebbles on the grass, in world units. */
  pebbleSpacing: number;
  pebbleCount: number;
  /** Space between the path edge and anything tall, in world units. */
  pathMargin: number;
  /** Worn dirt beside the road. */
  wear: { tint: number; edgeTint: number; speck: number };
  roadTint: number;
}

export const MEADOW_THEME: MapTheme = {
  seed: 20261215,
  grassCell: 340,
  frames: {
    tree: 'tree',
    bush: 'bush',
    rock: 'rock',
    pebbles: ['pebble_a', 'pebble_b'],
    pond: 'pond',
    dirt: 'dirt',
    patch: 'patch',
  },
  leafTints: [0xffffff, 0xf4ffe2, 0xe6f6d2, 0xfff2d6, 0xdff3da],
  patches: { cell: 190, dark: 0x3f7d2a, light: 0xfff6a8, darkAlpha: 0.3, lightAlpha: 0.16 },
  pebbleSpacing: 140,
  pebbleCount: 16,
  pathMargin: 8,
  wear: { tint: 0xe9d6b4, edgeTint: 0xdcc59c, speck: 0x8a7050 },
  roadTint: 0xffffff,
};
