import type Phaser from 'phaser';
import { attackRate, facingToward, frameIndexAt, launchWorld, pickAttack } from './animMath';
import type { AttackAction } from './animMath';

/** Where the projectile leaves the paw: pixels from the feet, in the atlas, for a right-facing frame (y is negative above the ground). */
export interface Anchors {
  cell: { w: number; h: number };
  actions: Record<string, { frames: number; release: number | null; launch: { x: number; y: number }[] }>;
}

/** How one action plays. `sequence` lists frame numbers in play order (idle ping-pongs). */
export interface ActionDef {
  fps: number;
  loop: boolean;
  sequence?: readonly number[];
}

/** Everything the player needs to know about one animal's atlas. */
export interface AnimalDef {
  /** Texture key the atlas is loaded under. Frames are named `<action>_<n>`. */
  key: string;
  /** Feet point as a 0..1 origin, from the atlas meta. */
  origin: { x: number; y: number };
  anchors: Anchors;
  actions: Record<string, ActionDef>;
}

export type Facing = 'left' | 'right';

export interface PlayOptions {
  /** Overrides the action's own looping. */
  loop?: boolean;
  /** Plays faster (above 1) or slower (below 1) than the action's own speed. Default 1. */
  rate?: number;
  /** For a throw: seconds until the next shot. Plays fast enough to finish in time and to release quickly (see attackRate). */
  fireSeconds?: number;
}

/**
 * Plays one animal's sprite-sheet actions. Every frame shares one canvas size and feet point, so switching actions
 * never jumps. A one-shot action (a throw) returns to `idle` when it ends. Flip is done with flipX around the feet.
 */
export class AnimalSprite {
  readonly image: Phaser.GameObjects.Image;
  /** Called once per throw on the frame where the projectile leaves the paw, with its position in the world. */
  onRelease: ((at: { x: number; y: number }, action: string) => void) | null = null;
  private action = 'idle';
  private loop = true;
  private elapsed = 0;
  private rate = 1;
  private facing: Facing = 'right';
  private released = false;
  private lastFrame = -1;

  /** `x`,`y` is the animal's feet. */
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly scale: number,
    private readonly def: AnimalDef,
  ) {
    this.image = scene.add.image(x, y, def.key, this.frameName('idle', 0)).setOrigin(def.origin.x, def.origin.y).setScale(scale);
    this.play('idle');
  }

  get current(): string {
    return this.action;
  }

  get facingSide(): Facing {
    return this.facing;
  }

  /** True while a one-shot action (a throw or the special) is playing. */
  get busy(): boolean {
    return !this.loop;
  }

  play(action: string, options: PlayOptions = {}): void {
    const def = this.def.actions[action];
    if (!def) return;
    this.action = action;
    this.loop = options.loop ?? def.loop;
    this.rate = options.rate && options.rate > 0 ? options.rate : 1;
    if (options.fireSeconds != null) {
      const info = this.def.anchors.actions[action];
      this.rate = attackRate(info?.frames ?? 1, info?.release ?? null, def.fps, options.fireSeconds);
    }
    this.elapsed = 0;
    this.released = false;
    this.lastFrame = -1;
    this.show();
  }

  face(side: Facing): void {
    this.facing = side;
    this.image.setFlipX(side === 'left');
  }

  /** Turns toward the target and plays the throw that matches its angle. Returns the action chosen. */
  aimAt(dx: number, dy: number): AttackAction {
    this.face(facingToward(dx, this.facing));
    const action = pickAttack(dx, dy);
    this.play(action);
    return action;
  }

  /**
   * Turns toward a world point and plays the throw that matches its angle. The angle is measured from the
   * side-throw paw (a steady reference point), not from the feet, so low targets pick attack_down.
   * (Measuring from each pose's own paw would flip-flop: the down paw sits lower, which flattens the angle.)
   */
  aimAtPoint(x: number, y: number, options: PlayOptions = {}): AttackAction {
    this.face(facingToward(x - this.image.x, this.facing));
    const paw = this.launchPoint('attack_side');
    const action = pickAttack(x - paw.x, y - paw.y);
    this.play(action, options);
    return action;
  }

  /** Jumps the clock ahead, so a crowd of animals does not breathe in step. */
  seek(ms: number): void {
    this.elapsed = Math.max(0, ms);
    this.show();
  }

  /** The world position where the projectile leaves the paw in the current pose (the release frame of a throw). */
  launchPoint(action: string = this.action): { x: number; y: number } {
    const info = this.def.anchors.actions[action];
    const n = Math.max(0, info?.release ?? Math.max(0, this.frameNumber()));
    return launchWorld({ x: this.image.x, y: this.image.y }, info?.launch[n] ?? { x: 0, y: 0 }, this.scale, this.facing);
  }

  update(deltaMs: number): void {
    this.elapsed += deltaMs * this.rate;
    const seq = this.sequence();
    const def = this.def.actions[this.action];
    if (!def) return;
    const i = frameIndexAt(this.elapsed, seq.length, def.fps, this.loop);
    if (i < 0) {
      this.play('idle');
      return;
    }
    const release = this.def.anchors.actions[this.action]?.release;
    if (!this.released && release != null && (seq[i] ?? 0) >= release) {
      this.released = true;
      this.onRelease?.(this.launchPoint(), this.action);
    }
    this.show();
  }

  destroy(): void {
    this.image.destroy();
  }

  private sequence(): readonly number[] {
    const def = this.def.actions[this.action];
    const count = this.def.anchors.actions[this.action]?.frames ?? 1;
    return def?.sequence ?? Array.from({ length: count }, (_, n) => n);
  }

  private frameNumber(): number {
    const seq = this.sequence();
    const def = this.def.actions[this.action];
    if (!def) return 0;
    const i = frameIndexAt(this.elapsed, seq.length, def.fps, this.loop);
    return seq[Math.max(0, i)] ?? 0;
  }

  private frameName(action: string, n: number): string {
    return `${action}_${n}`;
  }

  private show(): void {
    const n = this.frameNumber();
    if (n === this.lastFrame) return;
    this.lastFrame = n;
    this.image.setFrame(this.frameName(this.action, n));
  }
}
