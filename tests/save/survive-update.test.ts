import { describe, expect, test } from 'vitest';
import { backupFileName, buildBackup, parseBackup } from '../../src/save/backup';
import { decodeBlob, encodeBlob } from '../../src/save/codec';
import { createSaveStore, type BlobStore, type Clock } from '../../src/save/saveStore';
import { defaultSave, type SaveData } from '../../src/save/types';
import { stored } from './stored';

type Mem = BlobStore & { values: Map<string, unknown>; log: string[] };

function memory(): Mem {
  const values = new Map<string, unknown>();
  const log: string[] = [];
  return {
    values,
    log,
    async get(key) {
      return values.get(key);
    },
    async set(key, value) {
      log.push(key);
      values.set(key, value);
    },
  };
}

const instant: Clock = { now: () => 1e9, later: (run) => run() };

function manual() {
  let time = 1e9;
  let job: (() => void) | null = null;
  const clock: Clock = {
    now: () => time,
    later: (run) => {
      job = run;
    },
  };
  return { clock, fire: () => { const run = job; job = null; run?.(); }, advance: (ms: number) => void (time += ms), pending: () => job !== null };
}

/** Player 1 in the newest shape, with every field filled in. */
function playerOne(): SaveData {
  return {
    ...defaultSave(),
    settings: { musicVolume: 33, effectsVolume: 44, effectsScale: 55, autoStart: true, gameHints: false, colorBlindRange: true, bigButtons: false, showAimChoice: true },
    stars: { meadow: { easy: true, normal: true }, lily_pond: { easy: true, normal: false } },
    best: { meadow: 3, lily_pond: 1 },
    tutorialDone: true,
    autosave: { mapId: 'lily_pond', difficultyId: 'easy', round: 12, seeds: 777, hearts: 140, towers: [{ towerId: 'acorn_squirrel', x: 500, y: 360, tiers: [1, 0, 2], targetMode: 'strong', paid: 650 }] },
    powerups: { snail_shell: 4, golden_acorn: 2, seed_rain: 0, heart_berry: 7, leaf_storm: 1 },
    gift: { lastClaimDate: '2026-12-01', streakDay: 3 },
    stickers: { gloop_berry: '2026-12-18' },
    decor: { owned: ['pumpkin'], placed: { pumpkin: { x: 800, y: 800 } }, spent: 1, bonus: 2 },
  };
}

function playerTwo(): SaveData {
  return {
    ...defaultSave(),
    stars: { meadow: { easy: true, normal: false } },
    best: { meadow: 2 },
    tutorialDone: true,
    powerups: { snail_shell: 9, golden_acorn: 0, seed_rain: 3, heart_berry: 1, leaf_storm: 5 },
    gift: { lastClaimDate: '2026-12-17', streakDay: 5 },
    stickers: { gloop_berry: '2026-12-10' },
    decor: { owned: ['pumpkin'], placed: {}, spent: 1, bonus: 0 },
  };
}

type Shape = { name: string; drop: (keyof SaveData)[] };
const SHAPES: Shape[] = [
  { name: 'before power-ups', drop: ['powerups', 'gift', 'stickers', 'decor', 'best'] },
  { name: 'before the daily gift', drop: ['gift', 'stickers', 'decor'] },
  { name: 'before stickers', drop: ['stickers', 'decor'] },
  { name: 'before decorations', drop: ['decor'] },
  { name: 'current', drop: [] },
];

function inShape(save: SaveData, shape: Shape): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...save };
  for (const key of shape.drop) delete copy[key];
  return copy;
}

/** What loading a save of this shape must give: every field the old save had is exactly as it was. */
function expected(save: SaveData, shape: Shape): Partial<SaveData> {
  const present: Record<string, unknown> = { ...save };
  for (const key of shape.drop) delete present[key];
  return present as Partial<SaveData>;
}

describe.each(SHAPES)('a save written $name', (shape) => {
  for (const encoded of [false, true]) {
    test(`keeps every field for both players (${encoded ? 'encoded' : 'plain'}), also after an update`, async () => {
      const primary = memory();
      const wrap = (value: unknown): unknown => (encoded ? encodeBlob(value) : value);
      primary.values.set('save', wrap(inShape(playerOne(), shape)));
      primary.values.set('save.p2', wrap(inShape(playerTwo(), shape)));
      primary.values.set('profiles', wrap({ players: [{ id: 'p1', animal: 'acorn_squirrel', color: '#e53935' }, { id: 'p2', animal: 'honey_bee', color: '#fbc02d' }], current: 'p1' }));

      const read = async (): Promise<[SaveData, SaveData]> => {
        const store = createSaveStore(primary, memory(), instant);
        const one = await store.load();
        const two = await store.switchTo('p2');
        await store.switchTo('p1');
        return [one, two];
      };
      const [one, two] = await read();
      expect(one).toMatchObject(expected(playerOne(), shape));
      expect(two).toMatchObject(expected(playerTwo(), shape));

      // An update is a new store over the same blobs. Nothing may be lost, even after a write.
      const update = createSaveStore(primary, memory(), instant);
      const again = await update.load();
      expect(again).toEqual(one);
      update.save(again, 'after update');
      await update.idle();
      const third = createSaveStore(primary, memory(), instant);
      expect(await third.load()).toEqual(one);
      expect(await third.switchTo('p2')).toEqual(two);
      // And what is on disk is now the encoded form.
      expect(decodeBlob(primary.values.get('save'))).toMatchObject({ ok: true, encoded: true });
    });
  }
});

describe('a single save from before players existed', () => {
  test('becomes player 1 untouched and player 2 starts empty', async () => {
    const primary = memory();
    primary.values.set('save', inShape(playerOne(), SHAPES[3]!));
    const store = createSaveStore(primary, memory(), instant);
    expect(await store.load()).toMatchObject(expected(playerOne(), SHAPES[3]!));
    expect(store.profiles().current).toBe('p1');
    expect(await store.switchTo('p2')).toEqual(defaultSave());
    expect(await store.switchTo('p1')).toMatchObject(expected(playerOne(), SHAPES[3]!));
  });
});

describe('writes during a load do not clobber', () => {
  test('a save made while the first load runs lands on the player who is current after the load', async () => {
    const primary = memory();
    primary.values.set('profiles', encodeBlob({ players: [{ id: 'p1', animal: 'acorn_squirrel', color: '#e53935' }, { id: 'p2', animal: 'honey_bee', color: '#fbc02d' }], current: 'p2' }));
    primary.values.set('save', encodeBlob(playerOne()));
    primary.values.set('save.p2', encodeBlob(playerTwo()));
    const slow: BlobStore = { get: async (key) => { await new Promise((r) => setTimeout(r, 5)); return primary.get(key); }, set: (key, value) => primary.set(key, value) };
    const store = createSaveStore(slow, memory(), instant);
    const loading = store.load();
    store.save({ ...defaultSave(), tutorialDone: false }, 'too early'); // would have gone to p1's key
    const loaded = await loading;
    await store.idle();
    expect(loaded).toEqual(playerTwo());
    expect(stored(primary.values, 'save')).toEqual(playerOne()); // player 1 untouched
  });

  test('a failed load never lets defaults overwrite the real save', async () => {
    const primary = memory();
    primary.values.set('save', encodeBlob(playerOne()));
    let fail = true;
    const flaky: BlobStore = { get: async (key) => { if (fail) throw new Error('idb not ready'); return primary.get(key); }, set: (key, value) => primary.set(key, value) };
    const store = createSaveStore(flaky, memory(), instant);
    await expect(store.load()).rejects.toThrow();
    store.save(defaultSave(), 'default after failed load');
    await store.idle();
    expect(primary.log).toEqual([]);
    expect(stored(primary.values, 'save')).toEqual(playerOne());
    fail = false; // a retry works and saving is back
    expect(await store.load()).toEqual(playerOne());
    store.save({ ...playerOne(), tutorialDone: false }, 'now fine');
    await store.idle();
    expect(stored(primary.values, 'save')).toMatchObject({ tutorialDone: false });
  });

  test('a write waiting during a profile switch goes to the player who made it', async () => {
    const primary = memory();
    const t = manual();
    const store = createSaveStore(primary, memory(), t.clock);
    await store.load();
    const slowSet: BlobStore = primary;
    void slowSet;
    const switching = store.switchTo('p2');
    store.save({ ...playerOne(), tutorialDone: true, best: { meadow: 3 } }, 'during switch');
    await switching;
    await store.idle();
    expect((stored(primary.values, 'save') as SaveData).best).toEqual({ meadow: 3 });
    expect(primary.values.has('save.p2')).toBe(false);
    expect(store.profiles().current).toBe('p2');
  });
});

describe('the last good copy and the encoded format', () => {
  test('a damaged blob falls back to .prev, and the bad one is kept as .corrupt', async () => {
    const primary = memory();
    const store = createSaveStore(primary, memory(), instant);
    await store.load();
    store.save(playerOne(), 'first');
    await store.idle();
    store.save({ ...playerOne(), tutorialDone: false }, 'second');
    await store.idle();
    expect(primary.values.has('save.prev')).toBe(true);
    const good = primary.values.get('save') as string;
    const bad = `${good.slice(0, 20)}X${good.slice(21)}`;
    primary.values.set('save', bad);
    const after = createSaveStore(primary, memory(), instant);
    const loaded = await after.load();
    expect(loaded.stars).toEqual(playerOne().stars); // from .prev
    expect(primary.values.get('save.corrupt')).toBe(bad);
  });

  test('a plain old save loads, and the next write stores it encoded', async () => {
    const primary = memory();
    primary.values.set('save', playerOne());
    const store = createSaveStore(primary, memory(), instant);
    expect(await store.load()).toEqual(playerOne());
    expect(typeof primary.values.get('save')).toBe('object');
    store.save(playerOne(), 'rewrite');
    await store.idle();
    expect(typeof primary.values.get('save')).toBe('string');
    expect((primary.values.get('save') as string).startsWith('LG1:')).toBe(true);
    expect(primary.values.get('save.prev')).toEqual(playerOne()); // the plain copy is the step back
  });

  test('a save with one wrong field keeps everything else (salvage) and the original is kept', async () => {
    const primary = memory();
    primary.values.set('save', { ...playerOne(), stars: { meadow: { easy: true, normal: true }, broken: 'x' } });
    const store = createSaveStore(primary, memory(), instant);
    const loaded = await store.load();
    expect(loaded.stars.meadow).toEqual({ easy: true, normal: true });
    expect(loaded.powerups).toEqual(playerOne().powerups);
    expect(loaded.stickers).toEqual(playerOne().stickers);
    expect(primary.values.has('save.corrupt')).toBe(true);
  });

  test('a save found only in localStorage (IndexedDB failed last time) is taken over', async () => {
    const primary = memory();
    const fallback = memory();
    fallback.values.set('save', playerOne());
    const store = createSaveStore(primary, fallback, instant);
    expect(await store.load()).toEqual(playerOne());
  });

  test('one failed write does not stop the ones after it', async () => {
    const primary = memory();
    let failNext = true;
    const flaky: BlobStore = { get: (k) => primary.get(k), set: async (k, v) => { if (failNext) { failNext = false; throw new Error('quota'); } await primary.set(k, v); } };
    const store = createSaveStore(flaky, memory(), instant);
    await store.load();
    store.save(playerOne(), 'fails');
    await store.idle();
    store.save({ ...playerOne(), tutorialDone: false }, 'works');
    await store.idle();
    expect(stored(primary.values, 'save')).toMatchObject({ tutorialDone: false });
  });
});

describe('each change is saved, throttled, and flushed when the page hides', () => {
  const changes: [string, (s: SaveData) => SaveData][] = [
    ['a setting', (s) => ({ ...s, settings: { ...s.settings, musicVolume: 12 } })],
    ['stars', (s) => ({ ...s, stars: { ...s.stars, forest: { easy: true, normal: false } } })],
    ['best', (s) => ({ ...s, best: { ...s.best, forest: 3 } })],
    ['item counts', (s) => ({ ...s, powerups: { ...s.powerups, snail_shell: 99 } })],
    ['stickers', (s) => ({ ...s, stickers: { ...s.stickers, gloop_berry: '2027-01-01' } })],
    ['decorations', (s) => ({ ...s, decor: { ...s.decor, bonus: 9 } })],
    ['the daily gift', (s) => ({ ...s, gift: { lastClaimDate: '2027-01-01', streakDay: 4 } })],
    ['the run (seeds, hearts, friends)', (s) => ({ ...s, autosave: { mapId: 'meadow', difficultyId: 'easy', round: 3, seeds: 1, hearts: 2, towers: [] } })],
  ];
  test.each(changes)('%s is written for the right player', async (_name, change) => {
    const primary = memory();
    const store = createSaveStore(primary, memory(), instant);
    await store.load();
    await store.switchTo('p2');
    store.save(change(playerTwo()), 'change');
    await store.idle();
    expect(stored(primary.values, 'save.p2')).toEqual(change(playerTwo()));
    expect(primary.values.has('save')).toBe(false);
  });

  test('a burst keeps the last value, and flush writes it at once', async () => {
    const primary = memory();
    const t = manual();
    const store = createSaveStore(primary, memory(), t.clock);
    await store.load();
    store.save({ ...playerOne(), best: { meadow: 1 } }, 'a');
    await store.idle();
    store.save({ ...playerOne(), best: { meadow: 2 } }, 'b');
    store.save({ ...playerOne(), best: { meadow: 3 } }, 'c');
    expect(t.pending()).toBe(true);
    expect((stored(primary.values, 'save') as SaveData).best).toEqual({ meadow: 1 }); // throttled
    await store.flush(); // the page is hiding
    expect((stored(primary.values, 'save') as SaveData).best).toEqual({ meadow: 3 });
    t.fire(); // the late timer finds nothing left to write
    await store.idle();
    expect((stored(primary.values, 'save') as SaveData).best).toEqual({ meadow: 3 });
  });
});

describe('backup and restore', () => {
  test('two players round trip through one encoded string', async () => {
    const source = memory();
    source.values.set('save', encodeBlob(playerOne()));
    source.values.set('save.p2', encodeBlob(playerTwo()));
    source.values.set('profiles', encodeBlob({ players: [{ id: 'p1', animal: 'acorn_squirrel', color: '#e53935' }, { id: 'p2', animal: 'honey_bee', color: '#fbc02d' }], current: 'p2' }));
    const store = createSaveStore(source, memory(), instant);
    await store.load();
    const text = await store.exportAll('2026-12-18');
    expect(text.startsWith('LG1:')).toBe(true);
    expect(backupFileName('2026-12-18')).toBe('leafguard-save-2026-12-18.txt');

    const parsed = parseBackup(`  ${text}\n`);
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.backup.saves.p1).toEqual(playerOne());
    expect(parsed.backup.saves.p2).toEqual(playerTwo());

    const target = memory();
    target.values.set('save', encodeBlob({ ...defaultSave(), tutorialDone: true })); // something to replace
    const fresh = createSaveStore(target, memory(), instant);
    await fresh.load();
    const current = await fresh.restoreAll(parsed.backup);
    expect(current).toEqual(playerTwo());
    const reopened = createSaveStore(target, memory(), instant);
    expect(await reopened.load()).toEqual(playerTwo());
    expect(await reopened.switchTo('p1')).toEqual(playerOne());
    expect(target.values.has('save.prev')).toBe(true); // the replaced save can still be got back
  });

  test('a damaged or foreign file is refused', () => {
    const good = buildBackup({ players: [{ id: 'p1', animal: 'acorn_squirrel', color: '#e53935' }], current: 'p1' }, { p1: playerOne() }, '2026-12-18');
    expect(parseBackup(good).ok).toBe(true);
    expect(parseBackup(`${good.slice(0, 12)}Z${good.slice(13)}`).ok).toBe(false);
    expect(parseBackup(encodeBlob({ hello: 'world' })).ok).toBe(false);
    expect(parseBackup(encodeBlob({ kind: 'leafguard-backup', version: 1, profiles: {}, saves: { p1: 'junk' } })).ok).toBe(false);
    expect(parseBackup('not a backup').ok).toBe(false);
  });
});
