import { expect, test } from 'vitest';
import { slideSwitchLayout } from '../../src/render/ui/slideSwitch';

test('ON puts the knob on the right and the word centred in the space to its left', () => {
  const l = slideSwitchLayout(340, 90, true);
  expect(l.knobX).toBeGreaterThan(0);
  expect(l.knobR).toBeCloseTo(45 - 5.4);
  expect(l.knobX + l.knobR).toBeCloseTo(170 - 5.4);
  expect(l.textX).toBeCloseTo((-170 + (l.knobX - l.knobR)) / 2);
  expect(l.textX).toBeLessThan(0);
  expect(l.fontSize).toBe(Math.round(90 * 0.45));
});

test('OFF mirrors it: knob left, word centred to its right', () => {
  const on = slideSwitchLayout(340, 90, true);
  const off = slideSwitchLayout(340, 90, false);
  expect(off.knobX).toBeCloseTo(-on.knobX);
  expect(off.textX).toBeCloseTo(-on.textX);
  expect(off.textX).toBeGreaterThan(0);
});

test('the knob always stays inside the pill', () => {
  for (const [w, h] of [[200, 80], [340, 90], [300, 100]] as const) {
    for (const v of [true, false]) {
      const l = slideSwitchLayout(w, h, v);
      expect(Math.abs(l.knobX) + l.knobR).toBeLessThanOrEqual(w / 2);
    }
  }
});
