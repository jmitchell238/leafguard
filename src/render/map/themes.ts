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
  /** The sea: how a map's `water` polygons are painted (a canvas texture, drawn once). */
  sea?: { shallow: string; deep: string; foam: string; glint: string };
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

type Scene = { frame: KitName; height: number; flank?: readonly KitName[] };

/** Twilight Garden: a moonlit garden of glowing fruit trees, topiary, lanterns and a fountain in the middle. */
export const TWILIGHT_THEME: MapTheme = {
  seed: 20261219,
  grassCell: 512,
  trees: ['tree_twilight_glow', 'tree_twilight_glow', 'tree_twilight_topiary', 'tree_twilight_topiary', 'tree_twilight_glow'],
  bigTrees: ['tree_twilight_glow', 'tree_twilight_topiary'],
  bushes: ['twilight_roses', 'twilight_lavender', 'twilight_moonflowers', 'twilight_roses'],
  understory: ['twilight_lavender', 'twilight_moonflowers', 'twilight_roses'],
  flowers: ['twilight_moonflowers', 'twilight_lavender', 'twilight_roses', 'twilight_moonflowers'],
  blotch: { dark: 0x061a2e, light: 0x9fd0ff, darkAlpha: 0.14, lightAlpha: 0.08, cell: 230 },
  flowerClusters: 16,
  flowerSpacing: 110,
  pathMargin: 6,
  ground: 'twilight_ground',
  road: 'twilight_road',
  roadDirtPx: 114,
  treeFoot: 'twilight_lavender',
  rocks: ['twilight_stones', 'twilight_hedge', 'twilight_stones'],
  tuft: 'twilight_lavender',
  pond: { frame: 'twilight_pool' },
  pondFloat: [],
  pondFloatSize: [26, 34],
  pondRing: ['twilight_stones', 'twilight_lavender', 'twilight_moonflowers', 'twilight_roses'],
  edgeProps: [
    { frame: 'twilight_bench', height: 58, count: 1 },
    { frame: 'twilight_lantern', height: 72, count: 2 },
    { frame: 'twilight_wheelbarrow', height: 54, count: 1 },
    { frame: 'twilight_birdbath', height: 62, count: 1 },
    { frame: 'twilight_paperlantern', height: 82, count: 1 },
  ],
  treeFeet: ['twilight_moonflowers', 'twilight_lavender'],
  groundBit: 'twilight_stones',
  lowFrames: ['twilight_lavender', 'twilight_moonflowers', 'twilight_roses', 'twilight_lavender'],
  scenes: {
    fountain: { frame: 'twilight_fountain', height: 150, flank: ['twilight_roses', 'twilight_lavender'] },
    lantern: { frame: 'twilight_lantern', height: 110, flank: ['twilight_moonflowers'] },
    statue: { frame: 'twilight_statue', height: 120, flank: ['twilight_lavender'] },
    bench: { frame: 'twilight_bench', height: 66, flank: ['twilight_moonflowers'] },
    birdbath: { frame: 'twilight_birdbath', height: 96, flank: ['twilight_roses'] },
    hedge_top_l: { frame: 'twilight_hedge', height: 74 },
    hedge_top_r: { frame: 'twilight_hedge', height: 74 },
  },
};

/** Sandy Shore: sand, palms and a boardwalk road along the sea. */
export const BEACH_THEME: MapTheme = {
  seed: 20261220,
  grassCell: 512,
  trees: ['tree_beach_palm', 'tree_beach_palm', 'tree_beach_palm_short'],
  bigTrees: ['tree_beach_palm', 'tree_beach_palm_short'],
  bushes: ['beach_grass', 'beach_grass', 'beach_rock'],
  understory: ['beach_grass', 'beach_grass', 'beach_starfish'],
  flowers: ['beach_scallop', 'beach_spiral', 'beach_starfish', 'beach_pebbles'],
  blotch: { dark: 0xb98a3c, light: 0xffffff, darkAlpha: 0.1, lightAlpha: 0.1, cell: 230 },
  flowerClusters: 14,
  flowerSpacing: 120,
  pathMargin: 6,
  ground: 'beach_ground',
  road: 'beach_road',
  roadDirtPx: 130,
  treeFoot: 'beach_grass',
  rocks: ['beach_rock', 'beach_pebbles', 'beach_rock'],
  tuft: 'beach_grass',
  pond: { frame: 'beach_pool_big' },
  pondSmall: 'beach_pool_small',
  pondFloat: [],
  pondFloatSize: [26, 34],
  pondRing: ['beach_pebbles', 'beach_grass', 'beach_starfish', 'beach_scallop'],
  edgeProps: [
    { frame: 'beach_driftwood', height: 50, count: 1 },
    { frame: 'beach_bucket', height: 52, count: 1 },
    { frame: 'beach_ball', height: 46, count: 1 },
    { frame: 'beach_rowboat', height: 70, count: 1 },
    { frame: 'beach_umbrella', height: 100, count: 1 },
  ],
  treeFeet: ['beach_scallop', 'beach_grass'],
  groundBit: 'beach_pebbles',
  lowFrames: ['beach_grass', 'beach_scallop', 'beach_spiral', 'beach_starfish'],
  sea: { shallow: '#5fd8d4', deep: '#1f8fc4', foam: '#ffffff', glint: '#e8fdff' },
  scenes: {
    sandcastle: { frame: 'beach_sandcastle', height: 120, flank: ['beach_grass', 'beach_scallop'] },
    umbrella: { frame: 'beach_umbrella', height: 150, flank: ['beach_bucket'] },
    rowboat: { frame: 'beach_rowboat', height: 84, flank: ['beach_grass'] },
    driftwood: { frame: 'beach_driftwood', height: 60, flank: ['beach_grass'] },
  },
};

/** Mushroom Hollow: a mossy glade of giant toadstools and glowing flowers, with a stepping-stone road. */
export const MUSHROOM_THEME: MapTheme = {
  seed: 20261221,
  grassCell: 512,
  trees: ['tree_mushroom_fairy', 'tree_mushroom_mossy', 'tree_mushroom_mossy', 'tree_mushroom_fairy'],
  bigTrees: ['tree_mushroom_fairy', 'tree_mushroom_mossy'],
  bushes: ['mushroom_fern', 'mushroom_grass', 'mushroom_fern', 'mushroom_red'],
  understory: ['mushroom_fern', 'mushroom_grass', 'mushroom_glowflower', 'mushroom_purple'],
  flowers: ['mushroom_glowflower', 'mushroom_purple', 'mushroom_orange', 'mushroom_red', 'mushroom_glowflower'],
  blotch: { dark: 0x0a2a14, light: 0xc8ffa0, darkAlpha: 0.14, lightAlpha: 0.08, cell: 230 },
  flowerClusters: 18,
  flowerSpacing: 100,
  pathMargin: 6,
  ground: 'mushroom_ground',
  road: 'mushroom_road',
  roadDirtPx: 120,
  treeFoot: 'mushroom_purple',
  rocks: ['mushroom_boulder', 'mushroom_stump', 'mushroom_boulder'],
  tuft: 'mushroom_grass',
  pondFloat: [],
  pondFloatSize: [26, 34],
  pondRing: ['mushroom_boulder', 'mushroom_fern', 'mushroom_grass', 'mushroom_glowflower'],
  edgeProps: [
    { frame: 'mushroom_log', height: 56, count: 1 },
    { frame: 'mushroom_stump', height: 54, count: 2 },
    { frame: 'mushroom_lantern', height: 82, count: 2 },
    { frame: 'mushroom_acorns', height: 40, count: 1 },
  ],
  treeFeet: ['mushroom_purple', 'mushroom_fern'],
  groundBit: 'mushroom_acorns',
  lowFrames: ['mushroom_fern', 'mushroom_grass', 'mushroom_glowflower', 'mushroom_orange'],
  scenes: {
    mushroom_house: { frame: 'mushroom_house', height: 130, flank: ['mushroom_purple', 'mushroom_orange'] },
    toadstool_a: { frame: 'mushroom_red', height: 130, flank: ['mushroom_blue', 'mushroom_purple'] },
    toadstool_b: { frame: 'mushroom_blue', height: 130, flank: ['mushroom_orange', 'mushroom_red'] },
    log_top: { frame: 'mushroom_log', height: 64, flank: ['mushroom_fern'] },
    boulder_bottom: { frame: 'mushroom_boulder', height: 74, flank: ['mushroom_fern'] },
    fairy_ring: { frame: 'mushroom_ring', height: 70 },
    stump: { frame: 'mushroom_stump', height: 74, flank: ['mushroom_orange'] },
  },
};

/** Berry Orchard: spring blossom trees, berry patches, a windmill and a red-earth road. */
export const ORCHARD_THEME: MapTheme = {
  seed: 20261222,
  grassCell: 512,
  trees: ['tree_orchard_cherry', 'tree_orchard_apple', 'tree_orchard_white', 'tree_orchard_apple', 'tree_orchard_cherry'],
  bigTrees: ['tree_orchard_cherry', 'tree_orchard_apple', 'tree_orchard_white'],
  bushes: ['orchard_bush', 'orchard_blueberry', 'orchard_raspberry', 'orchard_strawberry'],
  understory: ['orchard_bush', 'orchard_tulips', 'orchard_strawberry'],
  flowers: ['orchard_tulips', 'orchard_sunflowers', 'orchard_tulips', 'orchard_strawberry'],
  blotch: { dark: 0x2f7a2a, light: 0xfff2a0, darkAlpha: 0.1, lightAlpha: 0.08, cell: 230 },
  flowerClusters: 18,
  flowerSpacing: 100,
  pathMargin: 6,
  ground: 'orchard_ground',
  road: 'orchard_road',
  roadDirtPx: 128,
  treeFoot: 'orchard_strawberry',
  rocks: ['orchard_crate', 'orchard_basket', 'orchard_hive'],
  tuft: 'orchard_bush',
  pond: { frame: 'orchard_pond' },
  pondSmall: 'orchard_pond',
  pondFloat: [],
  pondFloatSize: [26, 34],
  pondRing: ['orchard_basket', 'orchard_bush', 'orchard_tulips', 'orchard_strawberry'],
  edgeProps: [
    { frame: 'orchard_fence', height: 62, count: 2 },
    { frame: 'orchard_wheelbarrow', height: 60, count: 1 },
    { frame: 'orchard_crate', height: 48, count: 1 },
    { frame: 'orchard_basket', height: 44, count: 1 },
  ],
  treeFeet: ['orchard_strawberry', 'orchard_tulips'],
  groundBit: 'orchard_basket',
  lowFrames: ['orchard_tulips', 'orchard_strawberry', 'orchard_sunflowers', 'orchard_bush'],
  scenes: {
    windmill: { frame: 'orchard_windmill', height: 160, flank: ['orchard_sunflowers', 'orchard_tulips'] },
    hive: { frame: 'orchard_hive', height: 84, flank: ['orchard_tulips'] },
    berries_l: { frame: 'orchard_blueberry', height: 78, flank: ['orchard_raspberry'] },
    crates_r: { frame: 'orchard_crate', height: 66, flank: ['orchard_basket'] },
    fence_l: { frame: 'orchard_fence', height: 66, flank: ['orchard_bush'] },
    flowers_r: { frame: 'orchard_sunflowers', height: 90, flank: ['orchard_tulips'] },
  },
};

/** The canyon walls: every rock blocker is a landmark of red stone, cycled through these. */
const CANYON_ROCKS: readonly Scene[] = [
  { frame: 'canyon_mesa', height: 200, flank: ['canyon_sage'] },
  { frame: 'canyon_boulder', height: 130, flank: ['canyon_pebbles'] },
  { frame: 'canyon_balanced', height: 170, flank: ['canyon_sage'] },
  { frame: 'canyon_arch', height: 165, flank: ['canyon_pebbles'] },
  { frame: 'canyon_mesa', height: 185, flank: ['canyon_tumbleweed'] },
  { frame: 'canyon_cave', height: 150, flank: ['canyon_sage'] },
];
const canyonScenes: Record<string, Scene> = {};
// Every rock blocker of the canyon (rock_00, rock_01, ...) is one of these, in turn, so no two neighbours match.
for (let n = 0; n < 60; n++) canyonScenes[`rock_${String(n).padStart(2, '0')}`] = CANYON_ROCKS[(n * 5 + Math.floor(n / 6)) % CANYON_ROCKS.length]!;

/** Rocky Canyon: red rock, mesas and saguaros, with a sandy trail. */
export const CANYON_THEME: MapTheme = {
  seed: 20261223,
  grassCell: 512,
  trees: ['canyon_mesa', 'canyon_mesa', 'canyon_saguaro', 'canyon_saguaro', 'tree_canyon_palm', 'canyon_balanced', 'canyon_arch'],
  bigTrees: ['canyon_mesa', 'canyon_arch', 'tree_canyon_palm', 'canyon_saguaro'],
  bushes: ['canyon_sage', 'canyon_cactus_round', 'canyon_pricklypear', 'canyon_tumbleweed'],
  understory: ['canyon_sage', 'canyon_tumbleweed', 'canyon_flowers'],
  flowers: ['canyon_flowers', 'canyon_sage', 'canyon_pebbles', 'canyon_flowers'],
  blotch: { dark: 0x7a2a10, light: 0xffd9a0, darkAlpha: 0.12, lightAlpha: 0.08, cell: 230 },
  flowerClusters: 12,
  flowerSpacing: 130,
  pathMargin: 6,
  ground: 'canyon_ground',
  road: 'canyon_road',
  roadDirtPx: 134,
  treeFoot: 'canyon_pebbles',
  rocks: ['canyon_boulder', 'canyon_balanced', 'canyon_boulder'],
  tuft: 'canyon_sage',
  pond: { frame: 'canyon_oasis' },
  pondFloat: [],
  pondFloatSize: [26, 34],
  pondRing: ['canyon_pebbles', 'canyon_sage', 'canyon_flowers', 'canyon_tumbleweed'],
  edgeProps: [
    { frame: 'canyon_minecart', height: 60, count: 1 },
    { frame: 'canyon_barrel', height: 56, count: 1 },
    { frame: 'canyon_tumbleweed', height: 48, count: 2 },
    { frame: 'canyon_cactus_round', height: 52, count: 1 },
  ],
  treeFeet: ['canyon_pebbles', 'canyon_sage'],
  groundBit: 'canyon_pebbles',
  lowFrames: ['canyon_sage', 'canyon_flowers', 'canyon_pebbles', 'canyon_tumbleweed'],
  scenes: canyonScenes,
};

/** Cloud Castle: a soft sky kingdom of cotton-candy trees, towers and a golden road. */
export const CLOUD_THEME: MapTheme = {
  seed: 20261224,
  grassCell: 512,
  trees: ['tree_cloud_candy', 'tree_cloud_lavender', 'tree_cloud_candy', 'tree_cloud_lavender'],
  bigTrees: ['tree_cloud_candy', 'tree_cloud_lavender'],
  bushes: ['cloud_bush', 'cloud_mound', 'cloud_flowers'],
  understory: ['cloud_bush', 'cloud_flowers', 'cloud_starflower'],
  flowers: ['cloud_flowers', 'cloud_starflower', 'cloud_flowers'],
  blotch: { dark: 0x6a7fc8, light: 0xffffff, darkAlpha: 0.1, lightAlpha: 0.12, cell: 230 },
  flowerClusters: 14,
  flowerSpacing: 110,
  pathMargin: 6,
  ground: 'cloud_ground',
  road: 'cloud_road',
  roadDirtPx: 100,
  treeFoot: 'cloud_starflower',
  rocks: ['cloud_mound', 'cloud_crystals', 'cloud_mound'],
  tuft: 'cloud_bush',
  pond: { frame: 'cloud_pool' },
  pondSmall: 'cloud_pool',
  pondFloat: [],
  pondFloatSize: [26, 34],
  pondRing: ['cloud_crystals', 'cloud_bush', 'cloud_flowers', 'cloud_starflower'],
  edgeProps: [
    { frame: 'cloud_column', height: 84, count: 1 },
    { frame: 'cloud_gifts', height: 60, count: 1 },
    { frame: 'cloud_kite', height: 84, count: 1 },
    { frame: 'cloud_balloon', height: 92, count: 1 },
    { frame: 'cloud_rainbow', height: 70, count: 1 },
  ],
  treeFeet: ['cloud_flowers', 'cloud_starflower'],
  groundBit: 'cloud_mound',
  lowFrames: ['cloud_bush', 'cloud_flowers', 'cloud_starflower', 'cloud_mound'],
  scenes: {
    castle: { frame: 'cloud_tower', height: 170, flank: ['cloud_bush', 'cloud_flowers'] },
    windmill: { frame: 'cloud_windmill', height: 140, flank: ['cloud_flowers'] },
    columns: { frame: 'cloud_column', height: 100, flank: ['cloud_starflower'] },
    crystals: { frame: 'cloud_crystals', height: 90 },
    gifts: { frame: 'cloud_gifts', height: 80, flank: ['cloud_bush'] },
    rainbow: { frame: 'cloud_rainbow', height: 100 },
    balloon: { frame: 'cloud_balloon', height: 120, flank: ['cloud_bush'] },
  },
};
