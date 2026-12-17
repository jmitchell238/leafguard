import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { GLOOP_LOOKS, bossFrame, confettiFrame, friendFrame, gloopFrame, gloopModFrame, projectileFrame, sceneryFrame } from '../../src/render/art';
import friends from '../../public/assets/friends.json';
import gloops from '../../public/assets/gloops.json';
import fx from '../../public/assets/fx.json';
import scenery from '../../public/assets/scenery.json';

interface Atlas {
  frames: Record<string, { rotated: boolean; frame: { w: number; h: number } }>;
  meta: { size: { w: number; h: number } };
}

const ATLASES: readonly Atlas[] = [friends, gloops, fx, scenery];

/** Badges the atlas does not have. generatePlaceholders still draws these. */
const PLACEHOLDER_KEYS = [
  gloopModFrame('sneaky'),
  gloopModFrame('bouncy'),
  gloopModFrame('helmet_small'),
  gloopModFrame('helmet_medium'),
  gloopModFrame('helmet_large'),
];

function packedFrames(): Set<string> {
  const names = new Set<string>();
  for (const atlas of ATLASES) {
    for (const name of Object.keys(atlas.frames)) names.add(name);
  }
  return names;
}

test('every picture the game asks for is in an atlas or the placeholder list', () => {
  const data = loadGameData();
  const packed = packedFrames();
  const asked = [
    ...data.towers.map((tower) => friendFrame(tower.id, 'base', 'idle', 0)),
    ...data.enemies.filter((enemy) => enemy.boss).map((enemy) => bossFrame(enemy.id)),
    ...data.enemies.filter((enemy) => !enemy.boss).flatMap((enemy) => Array.from({ length: GLOOP_LOOKS }, (_, look) => gloopFrame(enemy.id, 'idle', look))),
    ...PLACEHOLDER_KEYS,
    projectileFrame('acorn', 0),
    projectileFrame('quill', 0),
    projectileFrame('clap', 0),
    projectileFrame('chill_ring', 0),
    projectileFrame('honey', 0),
    ...[0, 1, 2, 3, 4, 5].map((n) => confettiFrame(n)),
    sceneryFrame('grass'),
    sceneryFrame('dirt'),
    sceneryFrame('road'),
    sceneryFrame('tree'),
    sceneryFrame('pond'),
    sceneryFrame('rock'),
    sceneryFrame('treehouse'),
  ];
  for (const key of asked) {
    expect(packed.has(key) || PLACEHOLDER_KEYS.includes(key), key).toBe(true);
  }
});

test('atlas pages stay within 2048 and are not rotated', () => {
  for (const atlas of ATLASES) {
    expect(atlas.meta.size.w).toBeLessThanOrEqual(2048);
    expect(atlas.meta.size.h).toBeLessThanOrEqual(2048);
    for (const frame of Object.values(atlas.frames)) {
      expect(frame.rotated).toBe(false);
      expect(frame.frame.w).toBeGreaterThan(0);
      expect(frame.frame.h).toBeGreaterThan(0);
    }
  }
});
