import honeyBeeAnchors from '../../../public/assets/anim/honey_bee_anchors.json';
import honeyBeeAtlas from '../../../public/assets/anim/honey_bee.json';
import porcupineAnchors from '../../../public/assets/anim/porcupine_pal_anchors.json';
import porcupineAtlas from '../../../public/assets/anim/porcupine_pal.json';
import penguinAnchors from '../../../public/assets/anim/snowball_penguin_anchors.json';
import penguinAtlas from '../../../public/assets/anim/snowball_penguin.json';
import squirrelAnchors from '../../../public/assets/anim/squirrel_anchors.json';
import squirrelAtlas from '../../../public/assets/anim/squirrel.json';
import bearAnchors from '../../../public/assets/anim/thunderclap_bear_anchors.json';
import bearAtlas from '../../../public/assets/anim/thunderclap_bear.json';
import type { ActionDef, AnimalDef, Anchors } from './AnimalSprite';

/** Every friend has these five actions, named the same, so one player and one Debug page serve them all. */
export const ANIMAL_ACTIONS = ['idle', 'attack_side', 'attack_up', 'attack_down', 'special'] as const;
export type AnimalAction = (typeof ANIMAL_ACTIONS)[number];

/** What the Debug page draws for a friend's shot. The game will launch its own projectiles later. */
export type ProjectileStyle = 'acorn' | 'quill' | 'shockwave' | 'snowball' | 'honey';

export interface AnimalInfo {
  /** The tower id in data/towers.json. */
  id: string;
  /** What the Debug page draws when this friend lets go. */
  projectile: ProjectileStyle;
  /** Texture key the atlas is loaded under. */
  key: string;
  /** Atlas file stem under `public/assets/anim/`. */
  file: string;
  def: AnimalDef;
  /** Visible (non-transparent) height of idle_0 in the atlas, in atlas pixels. Measured once from the PNG. */
  bodyPx: number;
  /** Visible body height of the friend's old static picture as drawn on the board (128-unit square), so friends keep their old relative sizes. */
  boardBodyHeight: number;
  /** How big to draw it on the Debug stage (atlas pixels are scaled by this). */
  stageScale: number;
}

const ONE_SHOT = (fps: number): ActionDef => ({ fps, loop: false });
const BOB: readonly number[] = [0, 1, 2, 3, 2, 1];

function make(
  id: string,
  file: string,
  projectile: ProjectileStyle,
  atlas: { meta: { origin: { x: number; y: number } } },
  anchors: unknown,
  idle: ActionDef,
  stageScale: number,
  bodyPx: number,
  boardBodyHeight: number,
  specialFps = 9,
): AnimalInfo {
  return {
    id,
    projectile,
    key: `anim_${id}`,
    file,
    stageScale,
    bodyPx,
    boardBodyHeight,
    def: {
      key: `anim_${id}`,
      origin: atlas.meta.origin,
      anchors: anchors as Anchors,
      actions: {
        idle,
        attack_side: ONE_SHOT(8),
        attack_up: ONE_SHOT(8),
        attack_down: ONE_SHOT(8),
        special: ONE_SHOT(specialFps),
      },
    },
  };
}

export const ANIMALS: readonly AnimalInfo[] = [
  make('acorn_squirrel', 'squirrel', 'acorn', squirrelAtlas, squirrelAnchors, { fps: 3, loop: true, sequence: BOB }, 2.4, 211, 109.25),
  make('porcupine_pal', 'porcupine_pal', 'quill', porcupineAtlas, porcupineAnchors, { fps: 3, loop: true, sequence: BOB }, 2.3, 209, 97.25),
  make('thunderclap_bear', 'thunderclap_bear', 'shockwave', bearAtlas, bearAnchors, { fps: 3, loop: true, sequence: BOB }, 2.3, 202, 109.75),
  make('snowball_penguin', 'snowball_penguin', 'snowball', penguinAtlas, penguinAnchors, { fps: 3, loop: true, sequence: BOB }, 2.2, 224, 104.75),
  // The bee hovers: its idle is a quicker wing-flap loop.
  make('honey_bee', 'honey_bee', 'honey', honeyBeeAtlas, honeyBeeAnchors, { fps: 8, loop: true, sequence: [0, 1, 3, 1] }, 2.3, 201, 96),
];

export function animalById(id: string): AnimalInfo | undefined {
  return ANIMALS.find((a) => a.id === id);
}

export function animalAtlasFiles(base: string, info: AnimalInfo): { png: string; json: string } {
  return { png: `${base}assets/anim/${info.file}.png`, json: `${base}assets/anim/${info.file}.json` };
}
