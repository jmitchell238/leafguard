import { expect, test } from 'vitest';
import { starsForWin } from '../../src/sim/stars';

test('no hearts lost is three stars', () => {
  expect(starsForWin(150, 150)).toBe(3);
  expect(starsForWin(200, 200)).toBe(3);
});

test('half the hearts or more is two stars, exactly half included', () => {
  expect(starsForWin(149, 150)).toBe(2);
  expect(starsForWin(75, 150)).toBe(2);
  expect(starsForWin(100, 200)).toBe(2);
});

test('less than half is one star, even with one heart left', () => {
  expect(starsForWin(74, 150)).toBe(1);
  expect(starsForWin(99, 200)).toBe(1);
  expect(starsForWin(1, 200)).toBe(1);
});
