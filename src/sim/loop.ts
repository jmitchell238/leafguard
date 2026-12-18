export const STEP = 1 / 60;
export const MAX_STEPS_PER_FRAME = 12;

export class FixedStepper {
  private acc = 0;
  speed: 0 | 1 | 2 | 3 = 1;
  /** Extra multiplier on top of speed (debug menu). */
  boost = 1;

  /** Call once per rendered frame with the real elapsed seconds. Returns steps to run. */
  advance(realDt: number): number {
    if (this.speed === 0) return 0;
    this.acc += Math.min(realDt, 0.25) * this.speed * this.boost;
    let steps = 0;
    while (this.acc >= STEP && steps < MAX_STEPS_PER_FRAME) {
      this.acc -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS_PER_FRAME) this.acc = 0;
    return steps;
  }
}
