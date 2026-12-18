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
  };
}
