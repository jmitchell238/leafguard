import { expect, test } from 'vitest';
import { audioBus } from '../../src/audio/audio';
import { particleCount } from '../../src/render/fx';
import { loadGameData } from '../../src/data/load';
import { fitSaveToLevels, nextMapId, unlockedMapIds } from '../../src/save/migrate';
import { fromAutosave } from '../../src/sim/snapshot';
import { createSaveStore, type BlobStore, type Clock } from '../../src/save/saveStore';
import { stored } from './stored';
import { defaultSave, type SaveData } from '../../src/save/types';

function memory(): BlobStore & { values: Map<string, unknown> } {
  const values = new Map<string, unknown>();
  return {
    values,
    async get(key: string) {
      return values.get(key);
    },
    async set(key: string, value: unknown) {
      values.set(key, value);
    },
  };
}

function clock(): Clock & { fire(): void; time: number } {
  let time = 0;
  let job: { at: number; run: () => void } | null = null;
  return {
    get time() {
      return time;
    },
    now: () => time,
    later(run, ms) {
      job = { at: time + ms, run };
    },
    fire() {
      const pending = job;
      job = null;
      if (!pending) return;
      time = pending.at;
      pending.run();
    },
  };
}

test('an empty store loads the defaults', async () => {
  const store = createSaveStore(memory(), memory());
  const save = await store.load();
  expect(save).toEqual(defaultSave());
  expect(save.settings.musicVolume).toBe(70);
  expect(save.settings.effectsVolume).toBe(80);
  expect(save.settings.effectsScale).toBe(100);
  expect('placement' in save.settings).toBe(false);
  expect(save.settings.autoStart).toBe(false);
});

test('a save round-trips, including an autosave', async () => {
  const primary = memory();
  const store = createSaveStore(primary, memory());
  const data: SaveData = {
    ...defaultSave(),
    tutorialDone: true,
    stars: { meadow: { easy: true, normal: false } },
    best: { meadow: 3 },
    autosave: {
      mapId: 'meadow',
      difficultyId: 'easy',
      round: 4,
      seeds: 320,
      hearts: 180,
      towers: [{ towerId: 'acorn_squirrel', x: 400, y: 300, tiers: [1, 0, 0], targetMode: 'last', paid: 290 }],
    },
  };
  store.save(data);
  await store.idle();
  const loaded = await createSaveStore(primary, memory()).load();
  expect(loaded).toEqual(data);
});

test('a corrupt blob returns defaults and is kept under save.corrupt', async () => {
  const primary = memory();
  primary.values.set('save', 'not a save');
  const store = createSaveStore(primary, memory());
  const loaded = await store.load();
  expect(loaded).toEqual(defaultSave());
  expect(primary.values.get('save.corrupt')).toBe('not a save');
});

test('version 0 runs the migration stub and keeps a known volume', async () => {
  const primary = memory();
  primary.values.set('save', { version: 0, musicVolume: 40, placement: 'drag' });
  const loaded = await createSaveStore(primary, memory()).load();
  expect(loaded.version).toBe(1);
  expect(loaded.settings.musicVolume).toBe(40);
  expect('placement' in loaded.settings).toBe(false);
  expect(loaded.settings.effectsVolume).toBe(80);
  expect(loaded.autosave).toBeNull();
});

test('a missing IndexedDB uses the localStorage fallback', async () => {
  const fallback = memory();
  const store = createSaveStore(null, fallback);
  const data = { ...defaultSave(), tutorialDone: true };
  store.save(data);
  await store.idle();
  expect(stored(fallback.values, 'save')).toEqual(data);
  expect(await store.load()).toEqual(data);
});

test('writes are at most one per second and keep the latest blob', async () => {
  const primary = memory();
  const timer = clock();
  const store = createSaveStore(primary, memory(), timer);
  store.save({ ...defaultSave(), tutorialDone: false });
  await store.idle();
  store.save({ ...defaultSave(), tutorialDone: true });
  store.save({ ...defaultSave(), stars: { meadow: { easy: true, normal: false } } });
  expect(stored(primary.values, 'save')).toEqual({ ...defaultSave(), tutorialDone: false });
  timer.fire();
  await store.idle();
  expect(stored(primary.values, 'save')).toEqual({
    ...defaultSave(),
    stars: { meadow: { easy: true, normal: false } },
  });
});

test('sound does nothing before the first tap, and sparkles turn off at scale 0', () => {
  expect(audioBus.unlocked).toBe(false);
  expect(() => audioBus.play('pop')).not.toThrow();
  expect(particleCount(0)).toBe(0);
  expect(particleCount(100)).toBe(6);
  expect(particleCount(50)).toBe(3);
});

const ranges = {
  maps: [
    { id: 'meadow', level: { order: 1, firstRound: 1, lastRound: 10 } },
    { id: 'autumn_woods', level: { order: 2, firstRound: 11, lastRound: 20 } },
  ],
};

function autosaveAt(mapId: string, round: number): SaveData {
  return {
    ...defaultSave(),
    stars: { meadow: { easy: true, normal: false } },
    autosave: { mapId, difficultyId: 'easy', round, seeds: 100, hearts: 90, towers: [] },
  };
}

test('an old meadow autosave past round 10 is dropped but its stars stay', () => {
  const old = fitSaveToLevels(autosaveAt('meadow', 23), ranges);
  expect(old.autosave).toBeNull();
  expect(old.stars.meadow).toEqual({ easy: true, normal: false });
});

test('autosaves inside their map range are kept, others are dropped', () => {
  expect(fitSaveToLevels(autosaveAt('meadow', 10), ranges).autosave?.round).toBe(10);
  expect(fitSaveToLevels(autosaveAt('autumn_woods', 11), ranges).autosave?.mapId).toBe('autumn_woods');
  expect(fitSaveToLevels(autosaveAt('autumn_woods', 5), ranges).autosave).toBeNull();
  expect(fitSaveToLevels(autosaveAt('lost_map', 3), ranges).autosave).toBeNull();
  expect(fitSaveToLevels(defaultSave(), ranges).autosave).toBeNull();
});

test('a map opens when it is first or the map before it has a star', () => {
  const four = {
    maps: [
      { id: 'a', level: { order: 2 } },
      { id: 'meadow', level: { order: 1 } },
      { id: 'c', level: { order: 3 } },
    ],
  };
  expect([...unlockedMapIds(four, {})]).toEqual(['meadow']);
  expect([...unlockedMapIds(four, { meadow: { easy: false, normal: true } })].sort()).toEqual(['a', 'meadow']);
  expect([...unlockedMapIds(four, { meadow: { easy: true, normal: false }, a: { easy: true, normal: false } })].sort()).toEqual([
    'a',
    'c',
    'meadow',
  ]);
  expect(nextMapId(four, 'meadow')).toBe('a');
  expect(nextMapId(four, 'c')).toBeUndefined();
});

test('a resumed autosave plays on from its real round with the map range', () => {
  const data = loadGameData();
  const world = fromAutosave(autosaveAt('meadow', 7).autosave!, data);
  expect(world.round).toBe(7);
  expect(world.firstRound).toBe(1);
  expect(world.lastRound).toBe(10);
  // Hearts come back as saved (90), but the star rule still measures against the difficulty's full hearts.
  expect(world.hearts).toBe(90);
  expect(world.startHearts).toBe(data.difficulties.find((d) => d.id === 'easy')!.lives);
});

test('an old save without best gets it from its star flags: Normal is 2, Easy only is 1', async () => {
  const primary = memory();
  const { best: _gone, ...old } = defaultSave();
  primary.values.set('save', {
    ...old,
    stars: { meadow: { easy: true, normal: true }, autumn_woods: { easy: true, normal: false }, third: { easy: false, normal: false } },
  });
  const loaded = await createSaveStore(primary, memory()).load();
  expect(loaded.best).toEqual({ meadow: 2, autumn_woods: 1 });
  expect(loaded.stars.meadow).toEqual({ easy: true, normal: true });
  expect(loaded.version).toBe(1);
});

test('a save with best keeps it, and an old save with no stars gets an empty best', async () => {
  const primary = memory();
  primary.values.set('save', { ...defaultSave(), stars: { meadow: { easy: true, normal: false } }, best: { meadow: 3, bogus: 9 } });
  expect((await createSaveStore(primary, memory()).load()).best).toEqual({ meadow: 3 });
  const { best: _gone, ...old } = defaultSave();
  primary.values.set('save', old);
  expect((await createSaveStore(primary, memory()).load()).best).toEqual({});
});

test('aim choice is hidden by default and an old save without it still loads', async () => {
  const { defaultSettings } = await import('../../src/save/types');
  const { readSave } = await import('../../src/save/migrate');
  expect(defaultSettings().showAimChoice).toBe(false);
  const old = JSON.parse(JSON.stringify(defaultSave())) as { settings: Record<string, unknown> };
  delete old.settings.showAimChoice;
  const read = readSave(old);
  expect(read.corrupt).toBe(false);
  expect(read.save.settings.showAimChoice).toBe(false);
});
