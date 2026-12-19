import { expect, test } from 'vitest';
import { powerupsData } from '../../src/data/powerups';
import { readSave } from '../../src/save/migrate';
import { defaultPowerups, fillPowerups, powerupsFrom } from '../../src/save/powerups';
import { defaultSave } from '../../src/save/types';

test('a new save starts with one of each power-up', () => {
  expect(Object.values(defaultSave().powerups)).toEqual([1, 1, 1, 1, 1]);
  expect(Object.keys(defaultSave().powerups)).toEqual(powerupsData.items.map((item) => item.id));
});

test('an older save with no backpack loads with one of each and keeps its progress', () => {
  const old = { ...defaultSave(), tutorialDone: true, stars: { meadow: { easy: true, normal: false } } } as Record<string, unknown>;
  delete old.powerups;
  const read = readSave(old);
  expect(read.corrupt).toBe(false);
  expect(read.save.powerups).toEqual(defaultPowerups());
  expect(read.save.tutorialDone).toBe(true);
  expect(read.save.stars.meadow?.easy).toBe(true);
});

test('saved counts are kept, whole and 0 or more, and broken ones fall back', () => {
  const raw = { ...defaultSave(), powerups: { snail_shell: 3, golden_acorn: 99, seed_rain: -2, heart_berry: 'x', ghost: 4 } };
  const loaded = readSave(raw).save.powerups;
  expect(loaded).toEqual({ snail_shell: 3, golden_acorn: 99, seed_rain: 0, heart_berry: 1, leaf_storm: 1 });
  expect('ghost' in loaded).toBe(false);
  expect(powerupsFrom('junk')).toEqual(defaultPowerups());
  expect(powerupsFrom([1, 2])).toEqual(defaultPowerups());
});

test('Fill backpack sets every power-up to the cap', () => {
  expect(Object.values(fillPowerups(defaultPowerups()))).toEqual([6, 6, 6, 6, 6]);
});
