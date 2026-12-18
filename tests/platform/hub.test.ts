import { expect, test } from 'vitest';
import { devHeartOverride } from '../../src/platform/dev';
import { HUB_URL } from '../../src/platform/hub';

test('home goes to the arcade hub and nowhere else', () => {
  expect(HUB_URL).toBe('https://jmitchell238.github.io/arcade-hub/');
});

test('the hearts override is ignored unless this is a dev build', () => {
  expect(devHeartOverride('?dev=1&hearts=1000000', false)).toBeNull();
  expect(devHeartOverride('?dev=1&hearts=1000000', true)).toBe(1000000);
  expect(devHeartOverride('?hearts=1000000', true)).toBeNull();
  expect(devHeartOverride('', true)).toBeNull();
});
