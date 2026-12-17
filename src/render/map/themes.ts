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
  /** The lawn picture (a seamless 1024 square) and the footpath strip. */
  ground: KitName;
  road: KitName;
  /** Pixels of dirt band in the road picture; it becomes trackWidth world units. */
  roadDirtPx: number;
  /** Small things at the foot of a grove: the first for tree blockers. */
  treeFoot: KitName;
  /** Rock blockers: pictures cycled across their three slots, and the tuft beside them. */
  rocks: readonly KitName[];
  tuft: KitName;
  /** Pond blockers: a painted lake from the kit (the meadow pond has its own picture), what floats on it, and the ring of bits around it. */
  pond?: { frame: KitName };
  /** A smaller lake picture for thin pond blockers. */
  pondSmall?: KitName;
  pondFloat: readonly KitName[];
  pondFloatSize: readonly [number, number];
  pondRing: readonly [KitName, KitName, KitName, KitName];
  /** Props dropped along the edges of the board: a log, a fence, a signpost. */
  edgeProps: readonly { frame: KitName; height: number; count: number }[];
  /** Mushroom-like and fern-like bits at the feet of trees, and the little stones on open grass. */
  treeFeet: readonly [KitName, KitName];
  groundBit: KitName;
  /** Low bits at the feet of the margin forest. */
  lowFrames: readonly KitName[];
  /** A blocker (by id) shown as one landmark with bushes beside it, instead of trees or rocks. */
  scenes?: Record<string, { frame: KitName; height: number; flank?: readonly KitName[] }>;
  /** Landmarks laid on the ground by world position, even over the road (a footbridge). */
  overlays?: readonly { frame: KitName; x: number; y: number; height: number; flipX?: boolean; rotation?: number }[];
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
  ground: 'grass',
  road: 'road',
  roadDirtPx: 128,
  treeFoot: 'mushrooms',
  rocks: ['stones'],
  tuft: 'grass_tuft',
  pondFloat: ['lilypad'],
  pondFloatSize: [24, 34],
  pondRing: ['stones', 'fern', 'grass_tuft', 'wildflowers'],
  edgeProps: [
    { frame: 'log', height: 54, count: 1 },
    { frame: 'stump', height: 50, count: 2 },
    { frame: 'fence', height: 60, count: 2 },
    { frame: 'signpost', height: 66, count: 1 },
  ],
  treeFeet: ['mushrooms', 'fern'],
  groundBit: 'stepping_stone',
  lowFrames: ['fern', 'mushrooms', 'grass_tuft', 'daisies', 'wildflowers', 'clover'],
};

/** Autumn Woods: a golden floor of fallen leaves under maples, oaks and birches, with a few pines. */
export const AUTUMN_THEME: MapTheme = {
  seed: 20261216,
  grassCell: 512,
  trees: [
    'tree_autumn_maple',
    'tree_autumn_maple',
    'tree_autumn_oak',
    'tree_autumn_oak',
    'tree_autumn_birch',
    'tree_autumn_birch',
    'tree_autumn_pine',
    'tree_autumn_pine',
    'tree_autumn_sapling',
  ],
  bigTrees: ['tree_autumn_maple', 'tree_autumn_oak', 'tree_autumn_birch'],
  bushes: ['autumn_bush', 'autumn_bush', 'autumn_leaves'],
  understory: ['autumn_fern', 'autumn_grass', 'autumn_bush', 'autumn_leaves'],
  flowers: ['autumn_leaves', 'autumn_grass', 'autumn_fern', 'autumn_leaves', 'autumn_pumpkins'],
  blotch: { dark: 0x6a3a10, light: 0xffd98a, darkAlpha: 0.12, lightAlpha: 0.09, cell: 230 },
  flowerClusters: 20,
  flowerSpacing: 100,
  pathMargin: 6,
  ground: 'autumn_ground',
  road: 'autumn_road',
  roadDirtPx: 122,
  treeFoot: 'autumn_mushrooms',
  rocks: ['autumn_stones', 'autumn_pumpkins', 'autumn_stones'],
  tuft: 'autumn_grass',
  pondFloat: ['autumn_leaves'],
  pondFloatSize: [24, 34],
  pondRing: ['autumn_stones', 'autumn_fern', 'autumn_grass', 'autumn_leaves'],
  edgeProps: [
    { frame: 'autumn_log', height: 54, count: 1 },
    { frame: 'autumn_stump', height: 52, count: 2 },
    { frame: 'autumn_fence', height: 60, count: 2 },
    { frame: 'autumn_basket', height: 52, count: 1 },
  ],
  treeFeet: ['autumn_mushrooms', 'autumn_fern'],
  groundBit: 'autumn_stones',
  lowFrames: ['autumn_fern', 'autumn_mushrooms', 'autumn_grass', 'autumn_leaves', 'autumn_leaves'],
};

/** Lily Pond: the meadow's green lawn and road, round trees and willows, and a big pond with reeds. */
export const POND_THEME: MapTheme = {
  ...MEADOW_THEME,
  seed: 20261217,
  trees: [
    'tree_pond_willow',
    'tree_pond_willow',
    'tree_pond_round',
    'tree_pond_round',
    'tree_pond_round',
    'tree_oak',
    'tree_birch',
    'tree_poplar',
  ],
  bigTrees: ['tree_pond_willow', 'tree_pond_round', 'tree_oak'],
  bushes: ['pond_bush', 'pond_bush', 'pond_grass'],
  understory: ['pond_grass', 'pond_bush', 'pond_cattails', 'pond_irises'],
  flowers: ['pond_daisies', 'pond_irises', 'pond_daisies', 'wildflowers', 'clover'],
  blotch: { dark: 0x2f7a4a, light: 0xe8ffd0, darkAlpha: 0.1, lightAlpha: 0.08, cell: 230 },
  treeFoot: 'pond_irises',
  rocks: ['pond_stones', 'pond_rock', 'pond_stones'],
  tuft: 'pond_grass',
  pond: { frame: 'pond_big' },
  pondSmall: 'pond_small',
  pondFloat: ['pond_lily_flower', 'pond_lilies', 'pond_lilies'],
  pondFloatSize: [40, 58],
  pondRing: ['pond_stones', 'pond_cattails', 'pond_irises', 'pond_daisies'],
  edgeProps: [
    { frame: 'pond_log', height: 50, count: 1 },
    { frame: 'pond_rock', height: 50, count: 2 },
    { frame: 'fence', height: 60, count: 2 },
    { frame: 'signpost', height: 66, count: 1 },
  ],
  treeFeet: ['pond_irises', 'pond_cattails'],
  groundBit: 'pond_stones',
  lowFrames: ['pond_grass', 'pond_daisies', 'pond_irises', 'pond_cattails', 'clover'],
};

/** Snowy Hill: drifts, snowy firs and bare birches, with a cabin and a snowman. */
export const SNOW_THEME: MapTheme = {
  seed: 20261218,
  grassCell: 512,
  trees: [
    'tree_snow_fir',
    'tree_snow_fir',
    'tree_snow_fir',
    'tree_snow_fir_small',
    'tree_snow_fir_small',
    'tree_snow_birch',
  ],
  bigTrees: ['tree_snow_fir', 'tree_snow_fir', 'tree_snow_birch'],
  bushes: ['snow_bush', 'snow_bush', 'snow_holly'],
  understory: ['snow_bush', 'snow_holly', 'snow_cones', 'snow_bush'],
  flowers: ['snow_balls', 'snow_holly', 'snow_cones', 'snow_balls', 'snow_holly'],
  blotch: { dark: 0x5f78b8, light: 0xffffff, darkAlpha: 0.08, lightAlpha: 0.12, cell: 230 },
  flowerClusters: 14,
  flowerSpacing: 120,
  pathMargin: 6,
  ground: 'snow_ground',
  road: 'snow_road',
  roadDirtPx: 112,
  treeFoot: 'snow_cones',
  rocks: ['snow_rock', 'snow_balls', 'snow_rock'],
  tuft: 'snow_bush',
  pond: { frame: 'snow_pond' },
  pondFloat: [],
  pondFloatSize: [26, 34],
  scenes: {
    cabin: { frame: 'snow_cabin', height: 150, flank: ['snow_holly', 'snow_firewood'] },
    hill: { frame: 'snow_rock', height: 330, flank: ['snow_bush', 'snow_bush', 'snow_cones', 'snow_holly'] },
    snowman: { frame: 'snow_snowman', height: 104, flank: ['snow_cones'] },
  },
  pondRing: ['snow_rock', 'snow_bush', 'snow_cones', 'snow_balls'],
  edgeProps: [
    { frame: 'snow_stump', height: 54, count: 2 },
    { frame: 'snow_firewood', height: 54, count: 1 },
    { frame: 'snow_fence', height: 62, count: 2 },
    { frame: 'snow_sign', height: 70, count: 1 },
    { frame: 'snow_sled', height: 46, count: 1 },
  ],
  treeFeet: ['snow_cones', 'snow_holly'],
  groundBit: 'snow_balls',
  lowFrames: ['snow_cones', 'snow_holly', 'snow_balls', 'snow_bush'],
};
