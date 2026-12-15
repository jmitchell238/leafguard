import { expect, test } from 'vitest';
import { audioBus } from '../../src/audio/audio';
import { particleCount } from '../../src/render/fx';
import { createSaveStore, type BlobStore, type Clock } from '../../src/save/saveStore';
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
  expect(save.settings.placement).toBe('confirm');
  expect(save.settings.autoStart).toBe(false);
});

test('a save round-trips, including an autosave', async () => {
  const primary = memory();
  const store = createSaveStore(primary, memory());
  const data: SaveData = {
    ...defaultSave(),
    tutorialDone: true,
    stars: { meadow: { easy: true, normal: false } },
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
  expect(loaded.settings.placement).toBe('drag');
  expect(loaded.settings.effectsVolume).toBe(80);
  expect(loaded.autosave).toBeNull();
});

test('a missing IndexedDB uses the localStorage fallback', async () => {
  const fallback = memory();
  const store = createSaveStore(null, fallback);
  const data = { ...defaultSave(), tutorialDone: true };
  store.save(data);
  await store.idle();
  expect(fallback.values.get('save')).toEqual(data);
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
  expect(primary.values.get('save')).toEqual({ ...defaultSave(), tutorialDone: false });
  timer.fire();
  await store.idle();
  expect(primary.values.get('save')).toEqual({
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
