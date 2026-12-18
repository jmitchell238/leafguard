/** Hold-to-sell for a child: the basket must be pressed and held; a quick tap only gives a hint. */
export const HOLD_SELL_SECONDS = 1;
/** Letting go before this much time counts as a quick tap (the hint is spoken). */
export const QUICK_TAP_SECONDS = 0.4;

export interface HoldState {
  holding: boolean;
  held: number;
}

export function holdStart(): HoldState {
  return { holding: true, held: 0 };
}

export function holdIdle(): HoldState {
  return { holding: false, held: 0 };
}

/** Move time forward. `done` turns true once, on the step that completes the hold; the hold then ends. */
export function holdAdvance(state: HoldState, dt: number, total = HOLD_SELL_SECONDS): { state: HoldState; done: boolean } {
  if (!state.holding) return { state, done: false };
  const held = state.held + Math.max(0, dt);
  if (held >= total) return { state: holdIdle(), done: true };
  return { state: { holding: true, held }, done: false };
}

/** Let go. `quick` is true when the hold was too short to have meant it. */
export function holdRelease(state: HoldState): { state: HoldState; quick: boolean } {
  return { state: holdIdle(), quick: state.holding && state.held < QUICK_TAP_SECONDS };
}

/** 0 to 1: how full the ring is. */
export function holdProgress(state: HoldState, total = HOLD_SELL_SECONDS): number {
  return state.holding ? Math.min(1, state.held / total) : 0;
}
