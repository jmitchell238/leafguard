/** Five taps in a row, each within this many milliseconds of the one before, open the debug menu. */
export const TAP_WINDOW_MS = 1500;
export const TAPS_NEEDED = 5;

export interface TapRun {
  count: number;
  at: number;
}

/** The tap run after one more tap at time `now`. A slow tap starts the count over at 1. */
export function nextTap(run: TapRun, now: number): TapRun {
  const quick = run.count > 0 && now - run.at <= TAP_WINDOW_MS;
  return { count: quick ? run.count + 1 : 1, at: now };
}
