/**
 * Every picture the game asks for goes through these helpers.
 * Views never write a frame key themselves.
 * PreloadScene is the only place that fills the keys in:
 * generated pictures while USE_PLACEHOLDERS is true, atlas files later.
 */
export const USE_PLACEHOLDERS = true;

function frame(n: number): string {
  return String(n).padStart(2, '0');
}

export function friendFrame(towerId: string, look: string, anim: string, n: number): string {
  return `friend/${towerId}/${look}/${anim}_${frame(n)}`;
}

/** Every gloop kind has this many painted looks: gloop/<id>/idle_00 .. idle_03. */
export const GLOOP_LOOKS = 4;

/** Pixels of body (square root of the painted area) in every gloop frame. All looks of a kind match. */
export function gloopBodyPx(enemyId: string): number {
  return enemyId === 'jelly_blimp' ? 240 : 150;
}

export function gloopFrame(enemyId: string, anim: string, n: number): string {
  return `gloop/${enemyId}/${anim}_${frame(n)}`;
}

/** The painted boss, one picture each: boss/<enemy id> in the gloops atlas. */
export function bossFrame(enemyId: string): string {
  return `boss/${enemyId}`;
}

export function gloopModFrame(name: string): string {
  return `gloop/mod/${name}`;
}

export function projectileFrame(projectile: string, n: number): string {
  return `fx/proj_${projectile}_${frame(n)}`;
}

export function confettiFrame(n: number): string {
  return `fx/confetti_${frame(n)}`;
}

export function mapFrame(key: string): string {
  return key;
}

export type SceneryName =
  | 'grass'
  | 'dirt'
  | 'road'
  | 'tree'
  | 'pond'
  | 'rock'
  | 'treehouse'
  | 'bush'
  | 'pebble_a'
  | 'pebble_b'
  | 'patch';

export function sceneryFrame(name: SceneryName): string {
  return `scenery/${name}`;
}

/** Frames of the generated map kit (public/assets/kit.png). */
export type KitName =
  | 'grass'
  | 'road'
  | 'bush_round'
  | 'bush_flower'
  | 'grass_tuft'
  | 'mushrooms'
  | 'stump'
  | 'log'
  | 'daisies'
  | 'wildflowers'
  | 'fence'
  | 'stepping_stone'
  | 'stones'
  | 'clover'
  | 'fern'
  | 'sunflowers'
  | 'lilypad'
  | 'signpost'
  | 'tree_oak'
  | 'tree_oak_small'
  | 'tree_poplar'
  | 'tree_cherry'
  | 'tree_fir'
  | 'tree_birch'
  | 'tree_apple'
  | 'tree_maple'
  | 'sapling'
  // Autumn Woods kit (kit_autumn.png)
  | 'tree_autumn_maple'
  | 'tree_autumn_oak'
  | 'tree_autumn_birch'
  | 'tree_autumn_pine'
  | 'tree_autumn_sapling'
  | 'autumn_bush'
  | 'autumn_leaves'
  | 'autumn_mushrooms'
  | 'autumn_log'
  | 'autumn_stump'
  | 'autumn_pumpkins'
  | 'autumn_basket'
  | 'autumn_fence'
  | 'autumn_stones'
  | 'autumn_grass'
  | 'autumn_fern'
  | 'autumn_ground'
  | 'autumn_road'
  // Lily Pond kit (kit_pond.png)
  | 'pond_big'
  | 'pond_small'
  | 'tree_pond_willow'
  | 'tree_pond_round'
  | 'pond_cattails'
  | 'pond_lily_flower'
  | 'pond_lilies'
  | 'pond_jetty'
  | 'pond_bridge'
  | 'pond_rock'
  | 'pond_stones'
  | 'pond_irises'
  | 'pond_daisies'
  | 'pond_bush'
  | 'pond_log'
  | 'pond_grass'
  // Snowy Hill kit (kit_snow.png)
  | 'tree_snow_fir'
  | 'tree_snow_fir_small'
  | 'tree_snow_birch'
  | 'snow_bush'
  | 'snow_snowman'
  | 'snow_rock'
  | 'snow_balls'
  | 'snow_pond'
  | 'snow_stump'
  | 'snow_sled'
  | 'snow_fence'
  | 'snow_cabin'
  | 'snow_holly'
  | 'snow_firewood'
  | 'snow_cones'
  | 'snow_sign'
  | 'snow_ground'
  | 'snow_road';

export function kitFrame(name: KitName): string {
  return `kit/${name}`;
}
