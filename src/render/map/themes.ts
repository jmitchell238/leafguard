import type { KitName } from '../art';

/**
 * How one map looks. A new map is its JSON path plus one of these.
 * Visual only: no gameplay numbers live here (those stay in data/).
 */
export interface MapTheme {
  /** Same seed, same meadow, every time. */
  seed: number;
  /** World units covered by one grass picture. */
  grassCell: number;
  /** Trees for the tree line and the groves. A name listed twice shows up twice as often. */
  trees: readonly KitName[];
  /** Trees that can stand alone as the big one in a grove. */
  bigTrees: readonly KitName[];
  bushes: readonly KitName[];
  /** Low leafy bits at the foot of trees and rocks. */
  understory: readonly KitName[];
  /** Small flower patches on open grass. */
  flowers: readonly KitName[];
  /** Soft blotches that break up the lawn: a dark green and a warm light. */
  blotch: { dark: number; light: number; darkAlpha: number; lightAlpha: number; cell: number };
  /** Flower patch clusters on open grass, and how far apart they sit. */
  flowerClusters: number;
  flowerSpacing: number;
  /** Space between the path edge and anything tall, in world units. */
  pathMargin: number;
}

export const MEADOW_THEME: MapTheme = {
  seed: 20261215,
  grassCell: 512,
  trees: [
    'tree_oak',
    'tree_oak',
    'tree_oak_small',
    'tree_poplar',
    'tree_poplar',
    'tree_cherry',
    'tree_fir',
    'tree_fir',
    'tree_birch',
    'tree_birch',
    'tree_apple',
    'tree_maple',
  ],
  bigTrees: ['tree_oak', 'tree_maple', 'tree_apple', 'tree_cherry', 'tree_birch'],
  bushes: ['bush_round', 'bush_flower', 'bush_round'],
  understory: ['fern', 'grass_tuft', 'bush_round', 'bush_flower'],
  flowers: ['daisies', 'wildflowers', 'clover', 'daisies', 'wildflowers', 'sunflowers'],
  blotch: { dark: 0x3f7d2a, light: 0xfff2a0, darkAlpha: 0.1, lightAlpha: 0.08, cell: 230 },
  flowerClusters: 22,
  flowerSpacing: 100,
  pathMargin: 6,
};
