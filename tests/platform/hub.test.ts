import { expect, test } from 'vitest';
import { devHeartOverride } from '../../src/platform/dev';
import { HUB_URL, starCount } from '../../src/platform/hub';

test('home goes to the arcade hub and nowhere else', () => {
  expect(HUB_URL).toBe('https://jmitchell238.github.io/arcade-hub/');
});

test('a map shows one star per difficulty won', () => {
  expect(starCount(undefined)).toBe(0);
  expect(starCount({ easy: true, normal: false })).toBe(1);
  expect(starCount({ easy: true, normal: true })).toBe(2);
});

test('the hearts override is ignored unless this is a dev build', () => {
  expect(devHeartOverride('?dev=1&hearts=1000000', false)).toBeNull();
  expect(devHeartOverride('?dev=1&hearts=1000000', true)).toBe(1000000);
  expect(devHeartOverride('?hearts=1000000', true)).toBeNull();
  expect(devHeartOverride('', true)).toBeNull();
});
