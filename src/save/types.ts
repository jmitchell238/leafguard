import type { Autosave } from '../sim/snapshot';

/** Saved choices from GAME_SPEC section 13. */
export interface Settings {
  musicVolume: number;
  effectsVolume: number;
  effectsScale: number;
  placement: 'confirm' | 'drag';
  autoStart: boolean;
  gameHints: boolean;
  colorBlindRange: boolean;
  bigButtons: boolean;
}

export interface SaveData {
  version: 1;
  settings: Settings;
  stars: Record<string, { easy: boolean; normal: boolean }>;
  tutorialDone: boolean;
  autosave: Autosave | null;
}

export function defaultSettings(): Settings {
  return {
    musicVolume: 70,
    effectsVolume: 80,
    effectsScale: 100,
    placement: 'confirm',
    autoStart: false,
    gameHints: true,
    colorBlindRange: false,
    bigButtons: true,
  };
}

export function defaultSave(): SaveData {
  return {
    version: 1,
    settings: defaultSettings(),
    stars: {},
    tutorialDone: false,
    autosave: null,
  };
}
