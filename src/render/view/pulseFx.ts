import type Phaser from 'phaser';
import { projectileFrame } from '../art';

/** How long one pulse effect lasts, in world seconds. */
export const PULSE_SECONDS = 0.45;
/** Snowballs in a full-strength burst. */
export const PULSE_BALLS = 9;
const MAX_ACTIVE = 4;

/** How many snowballs a burst throws. Zero means none (Effects set to 0). */
export function pulseBallCount(scale: number): number {
  if (!Number.isFinite(scale) || scale <= 0) return 0;
  return Math.max(3, Math.round(PULSE_BALLS * (Math.min(100, scale) / 100)));
}

/** Evenly spaced unit directions around a circle. `offset` turns the whole fan. */
export function burstDirections(count: number, offset = 0): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let n = 0; n < count; n++) {
    const angle = offset + (n / count) * Math.PI * 2;
    out.push({ x: Math.cos(angle), y: Math.sin(angle) });
  }
  return out;
}

/** 0 to 1 over the life of the effect, clamped. */
export function pulseProgress(now: number, start: number): number {
  return Math.min(1, Math.max(0, (now - start) / PULSE_SECONDS));
}

/** A quick squash then spring back: [scaleX, scaleY] multipliers at progress p (0..1). */
export function throwSquash(p: number): [number, number] {
  if (p >= 1 || p <= 0) return [1, 1];
  const wave = Math.sin(p * Math.PI) * (p < 0.3 ? 1 : 0.6) * Math.cos(p * Math.PI * 1.5);
  const amount = Math.max(-0.2, Math.min(0.2, wave * 0.2));
  return [1 + amount, 1 - amount];
}

interface Burst {
  towerUid: number;
  x: number;
  y: number;
  range: number;
  start: number;
  dirs: { x: number; y: number }[];
  balls: Phaser.GameObjects.Image[];
}

/** The Snowball Penguin's pulse hits everything in range at once, so it has no shot to draw. This draws one. */
export class PulseFx {
  private readonly active: Burst[] = [];
  private readonly spare: Phaser.GameObjects.Image[] = [];
  private readonly ring: Phaser.GameObjects.Graphics;
  private turn = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.ring = scene.add.graphics();
    this.ring.setDepth(5);
  }

  /** Start a burst. `scale` is the Effects setting; at 0 nothing is drawn. */
  play(towerUid: number, x: number, y: number, range: number, now: number, scale: number): void {
    // The squash is kept even with few balls, but not with Effects at 0.
    const count = pulseBallCount(scale);
    if (count === 0) return;
    const old = this.active.findIndex((b) => b.towerUid === towerUid);
    if (old >= 0) this.finish(old);
    if (this.active.length >= MAX_ACTIVE) this.finish(0);
    this.turn += 0.35;
    const dirs = burstDirections(count, this.turn);
    const balls: Phaser.GameObjects.Image[] = [];
    for (let n = 0; n < count; n++) {
      const image = this.spare.pop() ?? this.scene.add.image(0, 0, projectileFrame('chill_ring', 0));
      image.setActive(true).setVisible(true).setDepth(5);
      image.setPosition(x, y);
      balls.push(image);
    }
    this.active.push({ towerUid, x, y, range, start: now, dirs, balls });
  }

  /** Squash multipliers for a friend that just threw. [1, 1] when idle. */
  squashFor(towerUid: number, now: number): [number, number] {
    for (const burst of this.active) {
      if (burst.towerUid === towerUid) return throwSquash(pulseProgress(now, burst.start));
    }
    return [1, 1];
  }

  step(now: number): void {
    this.ring.clear();
    for (let i = this.active.length - 1; i >= 0; i--) {
      const burst = this.active[i]!;
      const p = pulseProgress(now, burst.start);
      if (p >= 1 || now < burst.start) {
        this.finish(i);
        continue;
      }
      const out = 1 - (1 - p) * (1 - p);
      const reach = burst.range * 0.92 * out;
      const size = 44 * (1 - 0.6 * p);
      for (let n = 0; n < burst.balls.length; n++) {
        const ball = burst.balls[n]!;
        const dir = burst.dirs[n]!;
        ball.setPosition(burst.x + dir.x * reach, burst.y + dir.y * reach);
        ball.setDisplaySize(size, size);
        ball.setAlpha(1 - p);
      }
      this.ring.lineStyle(8 * (1 - p) + 2, 0xbfe9ff, 0.7 * (1 - p));
      this.ring.strokeCircle(burst.x, burst.y, burst.range * out);
    }
  }

  private finish(index: number): void {
    const burst = this.active[index];
    if (!burst) return;
    for (const ball of burst.balls) {
      ball.setActive(false).setVisible(false);
      this.spare.push(ball);
    }
    this.active.splice(index, 1);
  }
}
