import { expect, test } from 'vitest';
import { HOLD_SELL_SECONDS, QUICK_TAP_SECONDS, holdAdvance, holdIdle, holdProgress, holdRelease, holdStart } from '../../src/render/ui/holdSell';

test('holding about a second finishes the sell exactly once', () => {
  let state = holdStart();
  let done = false;
  for (let n = 0; n < 59; n++) {
    const step = holdAdvance(state, 1 / 60);
    state = step.state;
    done = done || step.done;
  }
  expect(done).toBe(false);
  expect(holdProgress(state)).toBeGreaterThan(0.9);
  const last = holdAdvance(state, 1 / 60 + 0.01);
  expect(last.done).toBe(true);
  expect(last.state.holding).toBe(false);
  expect(holdAdvance(last.state, 5).done).toBe(false);
});

test('progress grows from 0 to 1 over the hold time', () => {
  expect(holdProgress(holdIdle())).toBe(0);
  expect(holdProgress({ holding: true, held: HOLD_SELL_SECONDS / 2 })).toBeCloseTo(0.5);
});

test('a quick tap is flagged, a long press let go early is not', () => {
  expect(holdRelease({ holding: true, held: QUICK_TAP_SECONDS / 2 }).quick).toBe(true);
  expect(holdRelease({ holding: true, held: QUICK_TAP_SECONDS + 0.2 }).quick).toBe(false);
  expect(holdRelease(holdIdle()).quick).toBe(false);
  expect(holdRelease(holdStart()).state.holding).toBe(false);
});

test('idle holds do not advance', () => {
  expect(holdAdvance(holdIdle(), 3).done).toBe(false);
});
