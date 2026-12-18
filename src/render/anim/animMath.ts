/** Pure helpers for the animal animation prototype: no Phaser, so they can be tested in plain Node. */

/** The Slow button plays everything at this fraction of normal speed. */
export const SLOW_FACTOR = 0.25;

/** How long one throw takes at normal speed, in milliseconds. */
export const ATTACK_MS = 900;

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

export function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOut(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function easeIn(t: number): number {
  return t * t;
}

/** Angles are degrees, clockwise positive (Phaser's way). Scales are 1 when at rest. */
export interface RigPose {
  /** Whole upper body leaning about the feet. */
  lean: number;
  /** Whole body stretch (breathing, crouching). */
  bodyScaleY: number;
  headAngle: number;
  headLift: number;
  tailAngle: number;
  armFrontAngle: number;
  /** The front arm stretches along itself when it reaches out to throw. */
  armFrontScale: number;
  armBackAngle: number;
  /** True while the squirrel still holds the acorn. */
  holdingAcorn: boolean;
  /** 0 when the thrown acorn is not in the air, else 0..1 along its flight. */
  flight: number;
}

const TWO_PI = Math.PI * 2;

/** The resting pose at `ms` into the idle loop: a slow breath, a swaying tail, a small head tilt. */
export function idlePose(ms: number): RigPose {
  const breath = Math.sin((ms / 1500) * TWO_PI);
  return {
    lean: 0,
    bodyScaleY: 1 + 0.014 * breath,
    headAngle: 3 * Math.sin((ms / 3000) * TWO_PI + 1),
    headLift: -3 * breath,
    tailAngle: 7 * Math.sin((ms / 2000) * TWO_PI),
    armFrontAngle: 2.5 * breath,
    armFrontScale: 1,
    armBackAngle: -2 * breath,
    holdingAcorn: true,
    flight: 0,
  };
}

/** The moment, as a fraction of the throw, when the acorn leaves the paw. */
export const RELEASE_AT = 0.55;
/** The moment the squirrel is holding a fresh acorn again. */
export const REGRAB_AT = 0.88;

/** The throw at `t` (0..1): wind up, arm back, throw, follow through, settle. Blends from idle at 0 and back at 1. */
export function attackPose(t: number, idleMs: number): RigPose {
  const base = idlePose(idleMs);
  const u = clamp01(t);
  let arm: number;
  let reach = 1;
  let lean: number;
  let crouch: number;
  let head: number;
  let tail: number;
  if (u < 0.3) {
    const k = easeOut(u / 0.3);
    arm = lerp(base.armFrontAngle, -70, k);
    lean = lerp(0, -4, k);
    crouch = lerp(1, 0.97, k);
    head = lerp(base.headAngle, -4, k);
    tail = lerp(base.tailAngle, -10, k);
  } else if (u < 0.45) {
    const k = (u - 0.3) / 0.15;
    arm = lerp(-70, -90, k);
    lean = -4 - 2 * k;
    crouch = 0.97;
    head = -4;
    tail = -10;
  } else if (u < 0.6) {
    const k = easeIn((u - 0.45) / 0.15);
    arm = lerp(-90, 15, k);
    reach = lerp(1, 1.3, k);
    lean = lerp(-6, 8, k);
    crouch = lerp(0.97, 1.03, k);
    head = lerp(-4, 5, k);
    tail = lerp(-10, 12, k);
  } else {
    const k = easeOut((u - 0.6) / 0.4);
    arm = lerp(15, base.armFrontAngle, k);
    reach = lerp(1.3, 1, k);
    lean = lerp(8, 0, k);
    crouch = lerp(1.03, base.bodyScaleY, k);
    head = lerp(5, base.headAngle, k);
    tail = lerp(12, base.tailAngle, k);
  }
  const flying = u >= RELEASE_AT && u < REGRAB_AT;
  return {
    lean,
    bodyScaleY: crouch,
    headAngle: head,
    headLift: base.headLift,
    tailAngle: tail,
    armFrontAngle: arm,
    armFrontScale: reach,
    armBackAngle: lerp(base.armBackAngle, 12, Math.sin(clamp01(u) * Math.PI)),
    holdingAcorn: !flying,
    flight: flying ? (u - RELEASE_AT) / (REGRAB_AT - RELEASE_AT) : 0,
  };
}
