/** Pure helpers for animal animation: no Phaser, so they can be tested in plain Node. */

/** The Slow button plays everything at this fraction of normal speed. */
export const SLOW_FACTOR = 0.25;

/** Milliseconds to feed an animation this frame: real time, or a quarter of it when Slow is on. */
export function scaledDelta(deltaMs: number, slow: boolean): number {
  return slow ? deltaMs * SLOW_FACTOR : deltaMs;
}

/**
 * Which frame of a flip-book is showing after `elapsedMs`.
 * A looping clip wraps. A clip that does not loop returns -1 once its last frame has been shown for a full frame.
 */
export function frameIndexAt(elapsedMs: number, frameCount: number, fps: number, loop: boolean): number {
  if (frameCount <= 0 || fps <= 0) return -1;
  const n = Math.floor((Math.max(0, elapsedMs) * fps) / 1000);
  if (loop) return n % frameCount;
  return n >= frameCount ? -1 : n;
}

/** The three aimed attacks (throw, clap, quills, spray: whatever the friend does). */
export type AttackAction = 'attack_up' | 'attack_side' | 'attack_down';

/** A target higher than this many degrees above level gets the throw-up pose. */
export const ATTACK_UP_DEG = 18;
/** A target lower than this many degrees below level gets the throw-down pose. */
export const ATTACK_DOWN_DEG = 18;

/**
 * Which throw pose to use for a target at (`dx`, `dy`) from the animal. Screen coordinates: y grows downward.
 * Only the angle above or below level matters, so a target on the left gets the same pose (the sprite is flipped).
 */
export function pickAttack(dx: number, dy: number): AttackAction {
  if (dx === 0 && dy === 0) return 'attack_side';
  const deg = (Math.atan2(-dy, Math.abs(dx)) * 180) / Math.PI;
  if (deg > ATTACK_UP_DEG) return 'attack_up';
  if (deg < -ATTACK_DOWN_DEG) return 'attack_down';
  return 'attack_side';
}

/** Which way a target lies: `left` when it is clearly to the left, else `right`. `current` is kept for a target straight above or below. */
export function facingToward(dx: number, current: 'left' | 'right'): 'left' | 'right' {
  if (Math.abs(dx) < 1) return current;
  return dx < 0 ? 'left' : 'right';
}

/** A launch point stored for a right-facing frame, as the animal's `facing` shows it (x is mirrored when facing left). */
export function mirrorLaunch(point: { x: number; y: number }, facing: 'left' | 'right'): { x: number; y: number } {
  return { x: facing === 'left' ? -point.x : point.x, y: point.y };
}

/** The world position of a launch point stored for a right-facing frame, for an animal standing at `feet` drawn at `scale`. */
export function launchWorld(
  feet: { x: number; y: number },
  point: { x: number; y: number },
  scale: number,
  facing: 'left' | 'right',
): { x: number; y: number } {
  const p = mirrorLaunch(point, facing);
  return { x: feet.x + p.x * scale, y: feet.y + p.y * scale };
}

/** Every Nth shot of a friend with a tier-3 upgrade is its special move; the rest are normal throws. */
export const SPECIAL_EVERY = 4;

/** Whether shot number `shotNumber` (1 for the first) should play the special, given the friend's highest owned tier. */
export function isSpecialShot(shotNumber: number, highestTier: number): boolean {
  return highestTier >= 3 && shotNumber > 0 && shotNumber % SPECIAL_EVERY === 0;
}

/** A throw may take at most this long to reach the frame where the shot leaves the paw, so the shot and the paw agree. */
export const MAX_WINDUP_SECONDS = 0.12;
/** A throw plays at most this many times faster than drawn. */
export const MAX_ATTACK_RATE = 3;

/**
 * How much faster than drawn to play a throw: enough to finish within `intervalSeconds` (the time between shots, so
 * shots never queue behind a long clip) and to reach the release frame within MAX_WINDUP_SECONDS. Never slower than 1.
 */
export function attackRate(frames: number, release: number | null, fps: number, intervalSeconds: number): number {
  if (frames <= 0 || fps <= 0) return 1;
  const fit = intervalSeconds > 0 ? frames / fps / (intervalSeconds * 0.9) : 1;
  const windup = release != null ? release / fps / MAX_WINDUP_SECONDS : 1;
  return Math.min(MAX_ATTACK_RATE, Math.max(1, fit, windup));
}

/** Where in its idle loop a friend starts, 0..cycleMs, spread by its uid so friends do not breathe in step. */
export function idleStartMs(uid: number, cycleMs: number): number {
  const golden = 0.6180339887;
  return (((uid * golden) % 1) + 1) % 1 * cycleMs;
}

/** How far below the friend's position its feet stand (the old picture was 128 high, centred on the position). */
export const BOARD_FEET_DROP = 56;

/** Draw scale that makes a friend's visible body (`bodyPx` tall in its atlas) `boardHeight` units tall on the board. */
export function boardScale(bodyPx: number, boardHeight: number): number {
  return bodyPx > 0 ? boardHeight / bodyPx : 1;
}

/** How far a shot's drawn position is nudged toward the paw at its start, fading to zero by `blendDistance` travelled. */
export function shotBlend(traveled: number, blendDistance: number): number {
  if (blendDistance <= 0) return 0;
  return Math.max(0, 1 - traveled / blendDistance);
}
