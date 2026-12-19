import { afterEach, expect, test, vi } from 'vitest';
import { devHeartOverride } from '../../src/platform/dev';
import { HUB_URL, goHub } from '../../src/platform/hub';
import { localDateString, today } from '../../src/platform/today';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test('hearts override: bad, zero, negative and non-numeric values are ignored', () => {
  expect(devHeartOverride('?dev=1&hearts=0', true)).toBeNull();
  expect(devHeartOverride('?dev=1&hearts=-5', true)).toBeNull();
  expect(devHeartOverride('?dev=1&hearts=abc', true)).toBeNull();
  expect(devHeartOverride('?dev=1', true)).toBeNull();
  expect(devHeartOverride('?dev=0&hearts=9', true)).toBeNull();
  expect(devHeartOverride('?dev=1&hearts=Infinity', true)).toBeNull();
  expect(devHeartOverride('?dev=1&hearts=25', true)).toBe(25);
});

test('goHub sends the window to the hub address', () => {
  const assign = vi.fn();
  vi.stubGlobal('window', { location: { assign } });
  goHub();
  expect(assign).toHaveBeenCalledExactlyOnceWith(HUB_URL);
});

test('localDateString pads month and day, and uses the local calendar', () => {
  expect(localDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  expect(localDateString(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  expect(localDateString(new Date(2024, 1, 29))).toBe('2024-02-29');
});

test('today reads the clock', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 2, 9, 12, 0));
  expect(today()).toBe('2027-03-09');
});

test('addDays moves a date across months, years and leap days, forwards and back', async () => {
  const { addDays } = await import('../../src/platform/today');
  expect(addDays('2026-12-18', 0)).toBe('2026-12-18');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
  expect(addDays('2026-12-18', 365)).toBe('2027-12-18');
});
