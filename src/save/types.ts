import type { Autosave } from '../sim/snapshot';
import { defaultDecor, type DecorState } from './decor';
import { defaultGift, type GiftState } from './dailyGift';
import { defaultPowerups, type Backpack } from './powerups';

/** Saved choices from GAME_SPEC section 13. */
export interface Settings {
  musicVolume: number;
  effectsVolume: number;
  effectsScale: number;
  autoStart: boolean;
  gameHints: boolean;
  colorBlindRange: boolean;
  bigButtons: boolean;
  /** Grown-up switch: show the First/Last/Close/Strong aim choice on a friend's panel. */
  showAimChoice: boolean;
}

export interface SaveData {
  version: 1;
  settings: Settings;
  stars: Record<string, { easy: boolean; normal: boolean }>;
  /** Best performance stars (1 to 3) ever won on each map, on any difficulty. */
  best: Record<string, 1 | 2 | 3>;
  tutorialDone: boolean;
  autosave: Autosave | null;
  /** Power-ups in the backpack, by id (no upper limit; data/powerups.json). */
  powerups: Backpack;
  /** The daily gift: last claim date and streak day. */
  gift: GiftState;
  /** Sticker book: sticker id -> the date it was earned ('YYYY-MM-DD'). */
  stickers: Record<string, string>;
  /** Treehouse decorations: what is bought, where each is placed, and the star wallet's spending. */
  decor: DecorState;
}

export function defaultSettings(): Settings {
  return {
    musicVolume: 70,
    effectsVolume: 80,
    effectsScale: 100,
    autoStart: false,
    gameHints: true,
    colorBlindRange: false,
    bigButtons: true,
    showAimChoice: false,
  };
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    settings: defaultSettings(),
    stars: {},
    best: {},
    tutorialDone: false,
    autosave: null,
    powerups: defaultPowerups(),
    gift: defaultGift(),
    stickers: {},
    decor: defaultDecor(),
  };
}
