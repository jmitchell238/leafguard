import anchors from '../../../public/assets/anim/squirrel_anchors.json';
import atlas from '../../../public/assets/anim/squirrel.json';
import type { ActionDef, AnimalDef, Anchors } from './AnimalSprite';

export const SQUIRREL_KEY = 'squirrel';

/** The five squirrel actions, in the order the Debug page lists them. */
export const SQUIRREL_ACTIONS = ['idle', 'throw_side', 'throw_up', 'throw_down', 'special'] as const;

const THROW: ActionDef = { fps: 8, loop: false };

export const SQUIRREL: AnimalDef = {
  key: SQUIRREL_KEY,
  origin: atlas.meta.origin,
  anchors: anchors as Anchors,
  actions: {
    idle: { fps: 3, loop: true, sequence: [0, 1, 2, 3, 2, 1] },
    throw_side: THROW,
    throw_up: THROW,
    throw_down: THROW,
    special: { fps: 9, loop: false },
  },
};

export function squirrelAtlasFiles(base: string): { png: string; json: string } {
  return { png: `${base}assets/anim/squirrel.png`, json: `${base}assets/anim/squirrel.json` };
}
