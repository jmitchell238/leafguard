import { beforeEach, expect, test, vi } from 'vitest';

interface Hooks {
  onNeedRefresh?: () => void;
  onRegisteredSW?: (url: string, reg: unknown) => void;
}
let hooks: Hooks = {};
const apply = vi.fn(() => Promise.resolve());
vi.mock('virtual:pwa-register', () => ({
  registerSW: (options: Hooks) => {
    hooks = options;
    return apply;
  },
}));

type Update = typeof import('../../src/platform/update');
let update: Update;

beforeEach(async () => {
  vi.resetModules();
  apply.mockClear();
  hooks = {};
  update = await import('../../src/platform/update');
});

test('a waiting version is not applied while a map is open', () => {
  update.startUpdates();
  hooks.onNeedRefresh?.();
  expect(apply).not.toHaveBeenCalled();
});

test('a waiting version is applied when the title screen opens', async () => {
  update.startUpdates();
  hooks.onNeedRefresh?.();
  update.setOnTitle(true);
  await vi.waitFor(() => expect(apply).toHaveBeenCalledWith(true));
});

test('a version that arrives while the title shows is applied at once', async () => {
  update.startUpdates();
  update.setOnTitle(true);
  expect(apply).not.toHaveBeenCalled();
  hooks.onNeedRefresh?.();
  await vi.waitFor(() => expect(apply).toHaveBeenCalledWith(true));
});

test('leaving the title does not apply anything', () => {
  update.startUpdates();
  hooks.onNeedRefresh?.();
  update.setOnTitle(false);
  expect(apply).not.toHaveBeenCalled();
});

test('checkForUpdate asks the worker, ignores a failure, and does nothing without one', async () => {
  expect(() => update.checkForUpdate()).not.toThrow();
  update.startUpdates();
  const listeners: Record<string, () => void> = {};
  vi.stubGlobal('document', {
    visibilityState: 'visible',
    addEventListener: (name: string, fn: () => void) => {
      listeners[name] = fn;
    },
  });
  vi.useFakeTimers();
  const reg = { update: vi.fn(() => Promise.reject(new Error('offline'))) };
  hooks.onRegisteredSW?.('sw.js', reg);
  update.checkForUpdate();
  expect(reg.update).toHaveBeenCalledTimes(1);
  listeners.visibilitychange?.();
  expect(reg.update).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(10 * 60 * 1000);
  expect(reg.update).toHaveBeenCalledTimes(3);
  update.setOnTitle(true);
  expect(reg.update).toHaveBeenCalledTimes(4);
  await Promise.resolve();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
