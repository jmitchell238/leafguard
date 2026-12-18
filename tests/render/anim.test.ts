import { expect, test } from 'vitest';
import {
  SLOW_FACTOR,
  THROW_DOWN_DEG,
  THROW_UP_DEG,
  facingToward,
  frameIndexAt,
  mirrorLaunch,
  pickThrow,
  scaledDelta,
} from '../../src/render/anim/animMath';
import atlas from '../../public/assets/anim/squirrel.json';
import anchors from '../../public/assets/anim/squirrel_anchors.json';
import { SQUIRREL, SQUIRREL_ACTIONS } from '../../src/render/anim/squirrelDef';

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

test('pickThrow chooses up, side or down by the angle to the target', () => {
  expect(pickThrow(100, 0)).toBe('throw_side');
  expect(pickThrow(100, -100)).toBe('throw_up');
  expect(pickThrow(100, 100)).toBe('throw_down');
  expect(pickThrow(0, -50)).toBe('throw_up');
  expect(pickThrow(0, 50)).toBe('throw_down');
  expect(pickThrow(0, 0)).toBe('throw_side');
  // a target on the left gets the same pose as the mirror image on the right
  expect(pickThrow(-100, -100)).toBe('throw_up');
  expect(pickThrow(-100, 100)).toBe('throw_down');
  expect(pickThrow(-100, 10)).toBe('throw_side');
});

test('pickThrow thresholds sit exactly at the limits', () => {
  const at = (deg: number) => [Math.cos((deg * Math.PI) / 180) * 100, -Math.sin((deg * Math.PI) / 180) * 100] as const;
  expect(pickThrow(...at(THROW_UP_DEG - 1))).toBe('throw_side');
  expect(pickThrow(...at(THROW_UP_DEG + 1))).toBe('throw_up');
  expect(pickThrow(...at(-(THROW_DOWN_DEG - 1)))).toBe('throw_side');
  expect(pickThrow(...at(-(THROW_DOWN_DEG + 1)))).toBe('throw_down');
});

test('facingToward turns toward the target and keeps the facing when the target is straight above or below', () => {
  expect(facingToward(50, 'left')).toBe('right');
  expect(facingToward(-50, 'right')).toBe('left');
  expect(facingToward(0, 'left')).toBe('left');
  expect(facingToward(0.4, 'right')).toBe('right');
});

test('mirrorLaunch flips x only when facing left', () => {
  expect(mirrorLaunch({ x: 80, y: -120 }, 'right')).toEqual({ x: 80, y: -120 });
  expect(mirrorLaunch({ x: 80, y: -120 }, 'left')).toEqual({ x: -80, y: -120 });
});

test('the squirrel atlas has every action, four frames each, all the same size, so the squirrel does not jitter', () => {
  const frames = Object.entries(atlas.frames);
  const expected = SQUIRREL_ACTIONS.flatMap((a) => [0, 1, 2, 3].map((n) => `${a}_${n}`));
  expect(frames.map(([name]) => name)).toEqual(expected);
  const first = frames[0]![1].frame;
  for (const [, f] of frames) {
    expect(f.frame.w).toBe(first.w);
    expect(f.frame.h).toBe(first.h);
    expect(f.frame.x + f.frame.w).toBeLessThanOrEqual(atlas.meta.size.w);
    expect(f.frame.y + f.frame.h).toBeLessThanOrEqual(atlas.meta.size.h);
  }
  expect(atlas.meta.origin.x).toBe(0.5);
  expect(atlas.meta.origin.y).toBeGreaterThan(0.5);
  expect(atlas.meta.origin.y).toBeLessThanOrEqual(1);
  expect(anchors.cell).toEqual({ w: first.w, h: first.h });
});

test('every action has a launch point per frame and a release frame for the throws', () => {
  for (const action of SQUIRREL_ACTIONS) {
    const a = anchors.actions[action];
    expect(a.frames).toBe(4);
    expect(a.launch).toHaveLength(4);
    expect(SQUIRREL.actions[action]).toBeDefined();
    if (action === 'idle') expect(a.release).toBeNull();
    else expect(a.release).toBeGreaterThanOrEqual(0);
  }
});

test('the paw sits in front of the feet for every throw, higher for throw up than throw down', () => {
  const at = (action: 'throw_side' | 'throw_up' | 'throw_down' | 'special') => {
    const a = anchors.actions[action];
    return a.launch[a.release!]!;
  };
  for (const action of ['throw_side', 'throw_up', 'throw_down', 'special'] as const) {
    expect(at(action).x).toBeGreaterThan(20);
    expect(at(action).y).toBeLessThan(0);
  }
  expect(at('throw_up').y).toBeLessThan(at('throw_side').y);
  expect(at('throw_down').y).toBeGreaterThan(at('throw_side').y);
});
