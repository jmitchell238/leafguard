import { describe, expect, test } from 'vitest';
import {
  SLOW_FACTOR,
  ATTACK_DOWN_DEG,
  ATTACK_UP_DEG,
  facingToward,
  frameIndexAt,
  mirrorLaunch,
  pickAttack,
  scaledDelta,
} from '../../src/render/anim/animMath';
import { ANIMALS, ANIMAL_ACTIONS } from '../../src/render/anim/animalDefs';
import { BLIZZARD_BALLS, FAN_DEG, FOUNTAIN_QUILLS, HOSE_BLOBS, REACH, volleyParts } from '../../src/render/anim/volley';
import honeyBeeAnchors from '../../public/assets/anim/honey_bee_anchors.json';
import honeyBeeAtlas from '../../public/assets/anim/honey_bee.json';
import porcupineAnchors from '../../public/assets/anim/porcupine_pal_anchors.json';
import porcupineAtlas from '../../public/assets/anim/porcupine_pal.json';
import penguinAnchors from '../../public/assets/anim/snowball_penguin_anchors.json';
import penguinAtlas from '../../public/assets/anim/snowball_penguin.json';
import squirrelAnchors from '../../public/assets/anim/squirrel_anchors.json';
import squirrelAtlas from '../../public/assets/anim/squirrel.json';
import bearAnchors from '../../public/assets/anim/thunderclap_bear_anchors.json';
import bearAtlas from '../../public/assets/anim/thunderclap_bear.json';
import towers from '../../data/towers.json';

interface AtlasFile {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
  meta: { size: { w: number; h: number }; origin: { x: number; y: number } };
}
interface AnchorFile {
  cell: { w: number; h: number };
  actions: Record<string, { frames: number; release: number | null; launch: { x: number; y: number }[] }>;
}

/** Every friend's atlas and anchors, keyed by tower id. */
const FILES: Record<string, { atlas: AtlasFile; anchors: AnchorFile }> = {
  acorn_squirrel: { atlas: squirrelAtlas, anchors: squirrelAnchors },
  porcupine_pal: { atlas: porcupineAtlas, anchors: porcupineAnchors },
  thunderclap_bear: { atlas: bearAtlas, anchors: bearAnchors },
  snowball_penguin: { atlas: penguinAtlas, anchors: penguinAnchors },
  honey_bee: { atlas: honeyBeeAtlas, anchors: honeyBeeAnchors },
};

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

test('pickAttack chooses up, side or down by the angle to the target', () => {
  expect(pickAttack(100, 0)).toBe('attack_side');
  expect(pickAttack(100, -100)).toBe('attack_up');
  expect(pickAttack(100, 100)).toBe('attack_down');
  expect(pickAttack(0, -50)).toBe('attack_up');
  expect(pickAttack(0, 50)).toBe('attack_down');
  expect(pickAttack(0, 0)).toBe('attack_side');
  // a target on the left gets the same pose as the mirror image on the right
  expect(pickAttack(-100, -100)).toBe('attack_up');
  expect(pickAttack(-100, 100)).toBe('attack_down');
  expect(pickAttack(-100, 10)).toBe('attack_side');
});

test('pickAttack thresholds sit exactly at the limits', () => {
  const at = (deg: number) => [Math.cos((deg * Math.PI) / 180) * 100, -Math.sin((deg * Math.PI) / 180) * 100] as const;
  expect(pickAttack(...at(ATTACK_UP_DEG - 1))).toBe('attack_side');
  expect(pickAttack(...at(ATTACK_UP_DEG + 1))).toBe('attack_up');
  expect(pickAttack(...at(-(ATTACK_DOWN_DEG - 1)))).toBe('attack_side');
  expect(pickAttack(...at(-(ATTACK_DOWN_DEG + 1)))).toBe('attack_down');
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

describe.each(ANIMALS.map((a) => [a.id, a] as const))('%s sprite set', (id, info) => {
  const { atlas, anchors } = FILES[id]!;

  test('the actions are the shared five', () => {
    expect(Object.keys(info.def.actions)).toEqual([...ANIMAL_ACTIONS]);
  });

  test('the atlas has every action, four frames each, all the same size, so the animal does not jitter', () => {
    const frames = Object.entries(atlas.frames);
    const expected = ANIMAL_ACTIONS.flatMap((a) => [0, 1, 2, 3].map((n) => `${a}_${n}`));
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

  test('every action has a launch point per frame and a release frame for the attacks', () => {
    for (const action of ANIMAL_ACTIONS) {
      const a = anchors.actions[action]!;
      expect(a.frames).toBe(4);
      expect(a.launch).toHaveLength(4);
      expect(info.def.actions[action]).toBeDefined();
      if (action === 'idle') expect(a.release).toBeNull();
      else {
        expect(a.release).toBeGreaterThanOrEqual(0);
        expect(a.release).toBeLessThan(4);
      }
    }
  });

  test('every launch point sits on the body: inside the cell, in front of the feet, above the ground', () => {
    const { w, h } = anchors.cell;
    const groundToTop = atlas.meta.origin.y * h;
    for (const action of ANIMAL_ACTIONS) {
      for (const p of anchors.actions[action]!.launch) {
        expect(Math.abs(p.x)).toBeLessThan(w / 2);
        expect(p.y).toBeGreaterThan(-groundToTop);
        expect(p.y).toBeLessThan(h - groundToTop);
      }
    }
    for (const action of ['attack_side', 'attack_up', 'attack_down', 'special'] as const) {
      const a = anchors.actions[action]!;
      const p = a.launch[a.release!]!;
      expect(p.x).toBeGreaterThan(-w / 4);
    }
  });

  test('the attack up leaves from higher than the side attack, and the attack down from lower', () => {
    const at = (action: 'attack_side' | 'attack_up' | 'attack_down') => {
      const a = anchors.actions[action]!;
      return a.launch[a.release!]!;
    };
    expect(at('attack_up').y).toBeLessThan(at('attack_side').y);
    expect(at('attack_down').y).toBeGreaterThan(at('attack_side').y);
  });
});

test('there is a set for every one of the five friends', () => {
  expect(ANIMALS.map((a) => a.id).sort()).toEqual(towers.map((t: { id: string }) => t.id).sort());
});

describe('Debug stand-in shots', () => {
  const from = { x: 0, y: 0 };
  const to = { x: REACH, y: 0 };
  const centre = { x: 0, y: -200 };
  const count = (style: Parameters<typeof volleyParts>[0], special: boolean) => volleyParts(style, special, from, to, centre).length;

  test('an attack is one shot for every friend', () => {
    for (const a of ANIMALS) expect(count(a.projectile, false)).toBe(1);
  });

  test('each special is its own volley', () => {
    expect(count('acorn', true)).toBe(3);
    expect(count('quill', true)).toBe(FOUNTAIN_QUILLS);
    expect(count('shockwave', true)).toBe(1);
    expect(count('snowball', true)).toBe(BLIZZARD_BALLS);
    expect(count('honey', true)).toBe(HOSE_BLOBS);
  });

  test('the fan is spread by FAN_DEG, the blizzard goes upward, the hose streams one after another', () => {
    const fan = volleyParts('acorn', true, from, to, centre);
    expect(fan[0]!.to.y).toBeLessThan(0);
    expect(fan[2]!.to.y).toBeGreaterThan(0);
    expect(Math.atan2(fan[2]!.to.y, fan[2]!.to.x)).toBeCloseTo((FAN_DEG * Math.PI) / 180, 5);
    for (const p of volleyParts('snowball', true, from, to, centre)) expect(p.to.y).toBeLessThan(-REACH / 2);
    const hose = volleyParts('honey', true, from, to, centre);
    expect(hose.map((p) => p.delay)).toEqual([...hose.map((p) => p.delay)].sort((a, b) => a - b));
    expect(hose[HOSE_BLOBS - 1]!.delay).toBeGreaterThan(hose[0]!.delay);
    const quills = volleyParts('quill', true, from, to, centre);
    expect(quills.some((p) => p.to.x > centre.x + 100)).toBe(true);
    expect(quills.some((p) => p.to.x < centre.x - 100)).toBe(true);
    expect(quills.some((p) => p.to.y > centre.y + 100)).toBe(true);
    expect(quills.some((p) => p.to.y < centre.y - 100)).toBe(true);
  });
});
