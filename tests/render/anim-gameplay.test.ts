import { describe, expect, test } from 'vitest';
import { ANIMALS } from '../../src/render/anim/animalDefs';
import {
  MAX_ATTACK_RATE,
  MAX_WINDUP_SECONDS,
  SPECIAL_EVERY,
  attackRate,
  boardScale,
  idleStartMs,
  isSpecialShot,
  launchWorld,
  shotBlend,
} from '../../src/render/anim/animMath';

describe('special cadence', () => {
  test('only friends with a tier-3 upgrade use it, every Nth shot', () => {
    expect(SPECIAL_EVERY).toBe(4);
    for (let n = 1; n <= 12; n++) expect(isSpecialShot(n, 2)).toBe(false);
    const specials = Array.from({ length: 12 }, (_, i) => i + 1).filter((n) => isSpecialShot(n, 3));
    expect(specials).toEqual([4, 8, 12]);
    expect(isSpecialShot(0, 3)).toBe(false);
  });
});

describe('attack speed fitting', () => {
  test('a slow friend plays a throw at its drawn speed (but still reaches the paw release quickly)', () => {
    // 4 frames at 8 fps = 0.5 s; shots 2 s apart; release on frame 1 = 0.125 s in.
    expect(attackRate(4, 1, 8, 2)).toBeCloseTo(0.125 / MAX_WINDUP_SECONDS, 5);
    expect(attackRate(4, null, 8, 2)).toBe(1);
  });
  test('fast shots speed the throw up so it finishes inside the interval, capped', () => {
    const rate = attackRate(4, null, 8, 0.25);
    expect(0.5 / rate).toBeLessThanOrEqual(0.25);
    expect(attackRate(4, 2, 8, 0.01)).toBe(MAX_ATTACK_RATE);
  });
  test('the release frame is reached within the windup limit', () => {
    const rate = attackRate(4, 2, 8, 5);
    expect(2 / 8 / rate).toBeLessThanOrEqual(MAX_WINDUP_SECONDS + 1e-9);
  });
  test('bad numbers never slow or break it', () => {
    expect(attackRate(0, 1, 8, 1)).toBe(1);
    expect(attackRate(4, 1, 0, 1)).toBe(1);
    expect(attackRate(4, null, 8, 0)).toBe(1);
  });
});

describe('launch point', () => {
  test('scales from the feet and mirrors x when facing left', () => {
    const feet = { x: 500, y: 400 };
    const point = { x: 60, y: -120 };
    expect(launchWorld(feet, point, 0.5, 'right')).toEqual({ x: 530, y: 340 });
    expect(launchWorld(feet, point, 0.5, 'left')).toEqual({ x: 470, y: 340 });
  });
});

describe('board sizing and stagger', () => {
  test('each friend body is drawn as tall as its old picture was on the board', () => {
    expect(boardScale(200, 100)).toBe(0.5);
    expect(boardScale(0, 100)).toBe(1);
    for (const a of ANIMALS) {
      const scale = boardScale(a.bodyPx, a.boardBodyHeight);
      expect(a.bodyPx * scale).toBeCloseTo(a.boardBodyHeight, 5);
      expect(a.bodyPx).toBeLessThanOrEqual(a.def.anchors.cell.h);
      expect(scale).toBeGreaterThan(0.4);
      expect(scale).toBeLessThan(0.65);
    }
  });
  test('idle starts spread across the cycle and stay inside it', () => {
    const starts = Array.from({ length: 20 }, (_, uid) => idleStartMs(uid, 2000));
    for (const s of starts) {
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThan(2000);
    }
    expect(new Set(starts.map((s) => Math.round(s))).size).toBeGreaterThan(15);
  });
  test('a shot sits on the paw at the start and on its true line after the blend distance', () => {
    expect(shotBlend(0, 140)).toBe(1);
    expect(shotBlend(70, 140)).toBeCloseTo(0.5, 5);
    expect(shotBlend(500, 140)).toBe(0);
    expect(shotBlend(10, 0)).toBe(0);
  });
});
