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
