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

export function gloopFrame(enemyId: string, anim: string, n: number): string {
  return `gloop/${enemyId}/${anim}_${frame(n)}`;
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
