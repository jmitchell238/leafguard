import { expect, test } from 'vitest';
import powerupsJson from '../../data/powerups.json';
import { powerupsData, validatePowerups } from '../../src/data/powerups';

test('the real power-ups file loads: five items, no cap, start 1', () => {
  expect(powerupsData.items.map((item) => item.id)).toEqual(['snail_shell', 'golden_acorn', 'seed_rain', 'heart_berry', 'leaf_storm']);
  expect('cap' in powerupsData).toBe(false);
  expect(powerupsData.earn).toEqual({ mapWin: 1, newBest: 1, bossDrop: 1 });
  expect(powerupsData.startCount).toBe(1);
  for (const item of powerupsData.items) expect(item.say.length).toBeGreaterThan(0);
});

test('the effect tuning numbers live in the data file', () => {
  expect(powerupsData.fx.seedIcons).toBeGreaterThanOrEqual(10);
  expect(powerupsData.fx.heartIcons).toBe(5);
  expect(powerupsData.fx.flyMs).toBeGreaterThan(0);
});

test('bad power-up data is refused with the file named', () => {
  const copy = (): typeof powerupsJson => JSON.parse(JSON.stringify(powerupsJson)) as typeof powerupsJson;
  expect(() => validatePowerups({ ...copy(), startCount: -1 })).toThrow('data/powerups.json');
  expect(() => validatePowerups({ ...copy(), items: [] })).toThrow('data/powerups.json');
  const dup = copy();
  dup.items.push({ ...dup.items[2]! });
  expect(() => validatePowerups(dup)).toThrow('duplicate id');
  const fast = copy();
  (fast.items[0] as { factor: number }).factor = 1.5;
  expect(() => validatePowerups(fast)).toThrow('data/powerups.json');
  const noFx = copy() as unknown as { fx?: unknown };
  delete noFx.fx;
  expect(() => validatePowerups(noFx)).toThrow('data/powerups.json');
  const odd = copy();
  (odd.items[0] as { effect: string }).effect = 'explode';
  expect(() => validatePowerups(odd)).toThrow('data/powerups.json');
});
