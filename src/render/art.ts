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

/** The boss's picture, or a big berry gloop if that picture is missing, so a boss is never a blank box. */
export function bossPicture(textures: { exists(key: string): boolean }, enemyId: string): string {
  const key = bossFrame(enemyId);
  return textures.exists(key) ? key : gloopFrame('berry', 'idle', 0);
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
  | 'snow_road'
  // Twilight Garden kit (kit_twilight.png)
  | 'twilight_pool'
  | 'twilight_fountain'
  | 'tree_twilight_topiary'
  | 'tree_twilight_glow'
  | 'twilight_lantern'
  | 'twilight_paperlantern'
  | 'twilight_hedge'
  | 'twilight_roses'
  | 'twilight_bench'
  | 'twilight_birdbath'
  | 'twilight_moonflowers'
  | 'twilight_statue'
  | 'twilight_stones'
  | 'twilight_arch'
  | 'twilight_lavender'
  | 'twilight_wheelbarrow'
  | 'twilight_ground'
  | 'twilight_road'
  // Sandy Shore kit (kit_beach.png)
  | 'beach_pool_big'
  | 'beach_pool_small'
  | 'tree_beach_palm'
  | 'tree_beach_palm_short'
  | 'beach_umbrella'
  | 'beach_sandcastle'
  | 'beach_spiral'
  | 'beach_scallop'
  | 'beach_pebbles'
  | 'beach_rock'
  | 'beach_grass'
  | 'beach_driftwood'
  | 'beach_bucket'
  | 'beach_ball'
  | 'beach_starfish'
  | 'beach_rowboat'
  | 'beach_ground'
  | 'beach_road'
  // Mushroom Hollow kit (kit_mushroom.png)
  | 'mushroom_red'
  | 'mushroom_blue'
  | 'mushroom_purple'
  | 'mushroom_orange'
  | 'tree_mushroom_fairy'
  | 'tree_mushroom_mossy'
  | 'mushroom_log'
  | 'mushroom_boulder'
  | 'mushroom_ring'
  | 'mushroom_glowflower'
  | 'mushroom_fern'
  | 'mushroom_house'
  | 'mushroom_stump'
  | 'mushroom_acorns'
  | 'mushroom_lantern'
  | 'mushroom_grass'
  | 'mushroom_ground'
  | 'mushroom_road'
  // Berry Orchard kit (kit_orchard.png)
  | 'tree_orchard_cherry'
  | 'tree_orchard_apple'
  | 'tree_orchard_white'
  | 'orchard_strawberry'
  | 'orchard_blueberry'
  | 'orchard_raspberry'
  | 'orchard_crate'
  | 'orchard_basket'
  | 'orchard_hive'
  | 'orchard_pond'
  | 'orchard_tulips'
  | 'orchard_sunflowers'
  | 'orchard_wheelbarrow'
  | 'orchard_windmill'
  | 'orchard_fence'
  | 'orchard_bush'
  | 'orchard_ground'
  | 'orchard_road'
  // Rocky Canyon kit (kit_canyon.png)
  | 'canyon_mesa'
  | 'canyon_boulder'
  | 'canyon_balanced'
  | 'canyon_saguaro'
  | 'canyon_cactus_round'
  | 'canyon_pricklypear'
  | 'canyon_sage'
  | 'canyon_tumbleweed'
  | 'canyon_oasis'
  | 'tree_canyon_palm'
  | 'canyon_arch'
  | 'canyon_pebbles'
  | 'canyon_minecart'
  | 'canyon_barrel'
  | 'canyon_flowers'
  | 'canyon_cave'
  | 'canyon_ground'
  | 'canyon_road'
  // Cloud Castle kit (kit_cloud.png)
  | 'cloud_tower'
  | 'cloud_bush'
  | 'cloud_mound'
  | 'cloud_rainbow'
  | 'cloud_starflower'
  | 'cloud_balloon'
  | 'tree_cloud_candy'
  | 'tree_cloud_lavender'
  | 'cloud_column'
  | 'cloud_gate'
  | 'cloud_pool'
  | 'cloud_crystals'
  | 'cloud_kite'
  | 'cloud_gifts'
  | 'cloud_windmill'
  | 'cloud_flowers'
  | 'cloud_ground'
  | 'cloud_road';

export function kitFrame(name: KitName): string {
  return `kit/${name}`;
}
