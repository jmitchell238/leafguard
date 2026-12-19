import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { fitSaveToLevels, nextMapId, readSave, unlockedMapIds } from '../../src/save/migrate';
import { defaultSave, defaultSettings } from '../../src/save/types';
import { powerupsData } from '../../src/data/powerups';
import { starTotal } from '../../src/save/starTotal';
import { fillPowerups } from '../../src/save/powerups';
import type { Autosave } from '../../src/sim/snapshot';

function v1(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...defaultSave(), ...extra };
}

const tower = { towerId: 'acorn_squirrel', x: 1, y: 2, tiers: [0, 0, 0], targetMode: 'first', paid: 100 };
const auto = { mapId: 'meadow', difficultyId: 'easy', round: 3, seeds: 5, hearts: 4, towers: [tower] };

test('nothing stored is a new save and not corrupt', () => {
  expect(readSave(undefined)).toEqual({ save: defaultSave(), corrupt: false });
  expect(readSave(null)).toEqual({ save: defaultSave(), corrupt: false });
});

test('values that are not a save object are corrupt and give defaults', () => {
  for (const raw of ['text', 42, true, [], [1, 2]]) {
    const read = readSave(raw);
    expect(read.corrupt).toBe(true);
    expect(read.save).toEqual(defaultSave());
  }
});

test('an unknown or missing version is corrupt', () => {
  expect(readSave({ version: 2 }).corrupt).toBe(true);
  expect(readSave({}).corrupt).toBe(true);
  expect(readSave({ version: '1' }).corrupt).toBe(true);
});

test('version 1 with a broken part is corrupt: settings, tutorial flag, stars, autosave', () => {
  expect(readSave(v1({ settings: null })).corrupt).toBe(true);
  expect(readSave(v1({ settings: { ...defaultSettings(), musicVolume: 101 } })).corrupt).toBe(true);
  expect(readSave(v1({ settings: { ...defaultSettings(), musicVolume: -1 } })).corrupt).toBe(true);
  expect(readSave(v1({ settings: { ...defaultSettings(), effectsVolume: Number.NaN } })).corrupt).toBe(true);
  expect(readSave(v1({ settings: { ...defaultSettings(), effectsScale: 'loud' } })).corrupt).toBe(true);
  for (const key of ['autoStart', 'gameHints', 'colorBlindRange', 'bigButtons'] as const) {
    expect(readSave(v1({ settings: { ...defaultSettings(), [key]: 'yes' } })).corrupt).toBe(true);
  }
  expect(readSave(v1({ tutorialDone: 'no' })).corrupt).toBe(true);
  expect(readSave(v1({ stars: [] })).corrupt).toBe(true);
  expect(readSave(v1({ stars: { meadow: { easy: true } } })).corrupt).toBe(true);
  expect(readSave(v1({ stars: { meadow: 'x' } })).corrupt).toBe(true);
  expect(readSave(v1({ autosave: 7 })).corrupt).toBe(true);
});

test('a broken autosave of every kind makes the save corrupt, a good one is kept', () => {
  const bad: unknown[] = [
    { ...auto, mapId: 3 },
    { ...auto, difficultyId: 'hard' },
    { ...auto, round: '3' },
    { ...auto, seeds: null },
    { ...auto, hearts: undefined },
    { ...auto, towers: 'none' },
    { ...auto, towers: [{ ...tower, towerId: 5 }] },
    { ...auto, towers: [{ ...tower, x: 'a' }] },
    { ...auto, towers: [{ ...tower, paid: 'a' }] },
    { ...auto, towers: [{ ...tower, targetMode: 'random' }] },
    { ...auto, towers: [{ ...tower, tiers: [0, 0] }] },
    { ...auto, towers: [{ ...tower, tiers: [0, 0, 'x'] }] },
    { ...auto, towers: [null] },
  ];
  for (const autosave of bad) expect(readSave(v1({ autosave })).corrupt).toBe(true);
  for (const targetMode of ['first', 'last', 'close', 'strong']) {
    const good = { ...auto, towers: [{ ...tower, targetMode }] } as unknown as Autosave;
    const read = readSave(v1({ autosave: good }));
    expect(read.corrupt).toBe(false);
    expect(read.save.autosave).toEqual(good);
  }
});

test('an old save with a placement choice drops it and keeps everything else', () => {
  const settings = { ...defaultSettings(), placement: 'drag', musicVolume: 12 };
  const read = readSave(v1({ settings, tutorialDone: true }));
  expect(read.corrupt).toBe(false);
  expect(read.save.settings).not.toHaveProperty('placement');
  expect(read.save.settings.musicVolume).toBe(12);
  expect(read.save.tutorialDone).toBe(true);
});

test('a version 1 save missing newer settings gets the defaults for them', () => {
  const { showAimChoice: _drop, ...older } = defaultSettings();
  const read = readSave(v1({ settings: older }));
  expect(read.corrupt).toBe(false);
  expect(read.save.settings.showAimChoice).toBe(false);
});

test('best from old star flags: normal wins over easy, saved best only goes up, junk is ignored', () => {
  const stars = { a: { easy: true, normal: true }, b: { easy: true, normal: false }, c: { easy: false, normal: false } };
  const best = { a: 1, b: 3, c: 7, d: 'x', e: 2, f: 0 };
  const read = readSave(v1({ stars, best }));
  expect(read.save.best).toEqual({ a: 2, b: 3, e: 2 });
});

test('missing backpack or gift fall back to defaults and bad ones too', () => {
  const read = readSave(v1({ powerups: undefined, gift: 'x' }));
  expect(read.save.powerups).toEqual(defaultSave().powerups);
  expect(read.save.gift).toEqual(defaultSave().gift);
});

test('version 0 reads settings from a nested object or the top level and ignores junk', () => {
  const nested = readSave({ version: 0, settings: { musicVolume: 10, effectsVolume: 20, effectsScale: 30, autoStart: true, gameHints: false, colorBlindRange: true, bigButtons: false, showAimChoice: true } });
  expect(nested.corrupt).toBe(false);
  expect(nested.save.settings).toEqual({ musicVolume: 10, effectsVolume: 20, effectsScale: 30, autoStart: true, gameHints: false, colorBlindRange: true, bigButtons: false, showAimChoice: true });
  const flat = readSave({ version: 0, musicVolume: 55, effectsVolume: 'loud', autoStart: 1 });
  expect(flat.save.settings.musicVolume).toBe(55);
  expect(flat.save.settings.effectsVolume).toBe(defaultSettings().effectsVolume);
  expect(flat.save.settings.autoStart).toBe(false);
  expect(flat.save.stars).toEqual({});
  expect(flat.save.autosave).toBeNull();
});

test('fitSaveToLevels: no autosave stays the same object, unknown map drops it', () => {
  const data = loadGameData();
  const empty = defaultSave();
  expect(fitSaveToLevels(empty, data)).toBe(empty);
  const unknown = { ...defaultSave(), autosave: { ...auto, mapId: 'nowhere' } as unknown as Autosave };
  expect(fitSaveToLevels(unknown, data).autosave).toBeNull();
});

test('every map autosave fits exactly between its first and last round', () => {
  const data = loadGameData();
  for (const map of data.maps) {
    const at = (round: number) => ({ ...defaultSave(), autosave: { ...auto, mapId: map.id, round } as unknown as Autosave });
    expect(fitSaveToLevels(at(map.level.firstRound), data).autosave).not.toBeNull();
    expect(fitSaveToLevels(at(map.level.lastRound), data).autosave).not.toBeNull();
    expect(fitSaveToLevels(at(map.level.firstRound - 1), data).autosave).toBeNull();
    expect(fitSaveToLevels(at(map.level.lastRound + 1), data).autosave).toBeNull();
  }
});

test('map unlocking follows the order, one star on either difficulty opens the next', () => {
  const data = loadGameData();
  const ordered = [...data.maps].sort((a, b) => a.level.order - b.level.order);
  expect([...unlockedMapIds(data, {})]).toEqual([ordered[0]!.id]);
  const stars = { [ordered[0]!.id]: { easy: true, normal: false } };
  expect(unlockedMapIds(data, stars).has(ordered[1]!.id)).toBe(true);
  expect(unlockedMapIds(data, stars).has(ordered[2]!.id)).toBe(false);
  const normalOnly = { [ordered[0]!.id]: { easy: false, normal: true } };
  expect(unlockedMapIds(data, normalOnly).has(ordered[1]!.id)).toBe(true);
  expect(unlockedMapIds(data, { [ordered[0]!.id]: { easy: false, normal: false } }).size).toBe(1);
  // a star two maps back does not skip a locked map
  expect(unlockedMapIds(data, { [ordered[1]!.id]: { easy: true, normal: true } }).has(ordered[2]!.id)).toBe(true);
});

test('nextMapId walks the level order and ends on the last map', () => {
  const data = loadGameData();
  const ordered = [...data.maps].sort((a, b) => a.level.order - b.level.order);
  for (let i = 0; i < ordered.length - 1; i++) expect(nextMapId(data, ordered[i]!.id)).toBe(ordered[i + 1]!.id);
  expect(nextMapId(data, ordered[ordered.length - 1]!.id)).toBeUndefined();
  expect(nextMapId(data, 'nowhere')).toBeUndefined();
});

test('starTotal adds the best stars and ignores broken entries', () => {
  expect(starTotal(undefined)).toBe(0);
  expect(starTotal({})).toBe(0);
  expect(starTotal({ a: 1, b: 2, c: 3 })).toBe(6);
  expect(starTotal({ a: 3, b: 9 as 3, c: 0 as 1 })).toBe(3);
});

test('fillPowerups adds to every item and keeps unknown ids out', () => {
  const filled = fillPowerups({ snail_shell: 2, stray: 9 }, 3);
  expect(Object.keys(filled).sort()).toEqual(powerupsData.items.map((i) => i.id).sort());
  expect(filled.snail_shell).toBe(5);
  expect(filled.seed_rain).toBe(3);
  expect(fillPowerups({}).seed_rain).toBe(5);
});
