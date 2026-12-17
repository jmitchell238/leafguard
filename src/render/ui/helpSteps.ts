/** First-time help hand steps (GAME_SPEC section 15 rule 10). No Phaser in here. */
export type HelpStep = 'card' | 'spot' | 'play' | 'done';

export type HelpEvent = 'selectCard' | 'clearPick' | 'placed' | 'roundStarted' | 'skip' | 'win';

/** The spot the hand points at on the Sunny Meadow: open grass inside the loop, above the pond. */
export const HELP_SPOT = { x: 850, y: 440 } as const;

/** Show the help only on a fresh round 1, and only until the first win or a skip. */
export function helpStartStep(tutorialDone: boolean, round: number): HelpStep {
  return !tutorialDone && round === 1 ? 'card' : 'done';
}

/** Next step for an event. 'done' is forever. */
export function helpNext(step: HelpStep, event: HelpEvent): HelpStep {
  if (step === 'done') return 'done';
  if (event === 'skip' || event === 'win') return 'done';
  switch (step) {
    case 'card':
      if (event === 'selectCard') return 'spot';
      if (event === 'placed') return 'play';
      return step;
    case 'spot':
      if (event === 'clearPick') return 'card';
      if (event === 'placed') return 'play';
      return step;
    case 'play':
      return event === 'roundStarted' ? 'done' : step;
  }
}
