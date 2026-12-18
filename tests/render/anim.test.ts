import { expect, test } from 'vitest';
import {
  ATTACK_MS,
  REGRAB_AT,
  RELEASE_AT,
  SLOW_FACTOR,
  attackPose,
  frameIndexAt,
  idlePose,
  scaledDelta,
} from '../../src/render/anim/animMath';
import sheet from '../../public/assets/anim/squirrel_sheet.json';
import rig from '../../public/assets/anim/squirrel_rig.json';

test('Slow plays at a quarter speed', () => {
  expect(SLOW_FACTOR).toBe(0.25);
  expect(scaledDelta(100, true)).toBe(25);
  expect(scaledDelta(100, false)).toBe(100);
});

test('frameIndexAt loops a clip and ends a one-shot clip', () => {
  expect(frameIndexAt(0, 4, 4, true)).toBe(0);
  expect(frameIndexAt(260, 4, 4, true)).toBe(1);
  expect(frameIndexAt(1000, 4, 4, true)).toBe(0);
  expect(frameIndexAt(999, 4, 4, false)).toBe(3);
  expect(frameIndexAt(1000, 4, 4, false)).toBe(-1);
  expect(frameIndexAt(10, 0, 4, true)).toBe(-1);
});

test('the idle pose breathes and sways but stays small', () => {
  for (let ms = 0; ms < 6000; ms += 100) {
    const pose = idlePose(ms);
    expect(Math.abs(pose.bodyScaleY - 1)).toBeLessThan(0.02);
    expect(Math.abs(pose.tailAngle)).toBeLessThanOrEqual(7);
    expect(pose.holdingAcorn).toBe(true);
    expect(pose.flight).toBe(0);
  }
});

test('the throw winds up, lets go of the acorn, and ends back at rest', () => {
  expect(ATTACK_MS).toBeGreaterThan(0);
  const start = attackPose(0, 0);
  expect(start.armFrontAngle).toBeCloseTo(idlePose(0).armFrontAngle, 5);
  expect(attackPose(0.45, 0).armFrontAngle).toBeLessThan(-60);
  expect(attackPose(0.6, 0).armFrontAngle).toBeGreaterThan(0);
  expect(attackPose(RELEASE_AT - 0.01, 0).holdingAcorn).toBe(true);
  const flying = attackPose((RELEASE_AT + REGRAB_AT) / 2, 0);
  expect(flying.holdingAcorn).toBe(false);
  expect(flying.flight).toBeGreaterThan(0);
  expect(flying.flight).toBeLessThan(1);
  const end = attackPose(1, 0);
  expect(end.holdingAcorn).toBe(true);
  expect(end.flight).toBe(0);
  expect(end.armFrontAngle).toBeCloseTo(idlePose(0).armFrontAngle, 5);
  expect(end.armFrontScale).toBe(1);
});

test('every sprite sheet frame has the same size, so the squirrel does not jitter', () => {
  const frames = Object.entries(sheet.frames);
  expect(frames.map(([name]) => name)).toEqual([...Array(4).keys()].map((n) => `idle_${n}`).concat([...Array(4).keys()].map((n) => `throw_${n}`)));
  const first = frames[0]![1].frame;
  for (const [, f] of frames) {
    expect(f.frame.w).toBe(first.w);
    expect(f.frame.h).toBe(first.h);
    expect(f.frame.x + f.frame.w).toBeLessThanOrEqual(sheet.meta.size.w);
    expect(f.frame.y + f.frame.h).toBeLessThanOrEqual(sheet.meta.size.h);
  }
  expect(sheet.meta.origin.x).toBe(0.5);
  expect(sheet.meta.origin.y).toBeGreaterThan(0.5);
  expect(sheet.meta.origin.y).toBeLessThanOrEqual(1);
});

test('the rig lists the six cut parts with joints inside each part', () => {
  expect(rig.parts.map((p) => p.name).sort()).toEqual(['acorn', 'arm_back', 'arm_front', 'body', 'head', 'tail']);
  for (const part of rig.parts) {
    expect(part.ox).toBeGreaterThanOrEqual(0);
    expect(part.ox).toBeLessThanOrEqual(1);
    expect(part.oy).toBeGreaterThanOrEqual(0);
    expect(part.oy).toBeLessThanOrEqual(1);
  }
});
