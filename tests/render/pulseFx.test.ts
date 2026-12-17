import { describe, expect, it } from 'vitest';
import { burstDirections, pulseBallCount, pulseProgress, throwSquash } from '../../src/render/view/pulseFx';

describe('pulse effect', () => {
  it('spreads unit directions evenly', () => {
    const dirs = burstDirections(8);
    expect(dirs).toHaveLength(8);
    for (const d of dirs) expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
    expect(dirs[4]!.x).toBeCloseTo(-1);
  });
  it('throws nothing when Effects is 0', () => {
    expect(pulseBallCount(0)).toBe(0);
    expect(pulseBallCount(100)).toBe(9);
    expect(pulseBallCount(50)).toBeGreaterThanOrEqual(3);
  });
  it('clamps progress and settles the squash', () => {
    expect(pulseProgress(5, 0)).toBe(1);
    expect(pulseProgress(0, 1)).toBe(0);
    expect(throwSquash(1)).toEqual([1, 1]);
    const [x, y] = throwSquash(0.15);
    expect(x * y).toBeLessThan(1.01);
    expect(x).not.toBe(1);
  });
});
