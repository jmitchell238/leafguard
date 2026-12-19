import { expect, test } from 'vitest';
import { addPlayer, canAddPlayer, currentPlayer, defaultProfiles, profilesFrom, saveKeyFor, switchPlayer } from '../../src/save/profiles';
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

const instant: Clock = { now: () => 1e9, later: (run) => run() };

/** A save written by the game before players existed (no stickers field). */
function oldSave(): Record<string, unknown> {
  const { stickers: _stickers, ...rest } = defaultSave();
  return {
    ...rest,
    tutorialDone: true,
    stars: { meadow: { easy: true, normal: true }, lily_pond: { easy: true, normal: false } },
    best: { meadow: 3, lily_pond: 1 },
    powerups: { snail_shell: 4, golden_acorn: 2, seed_rain: 0, heart_berry: 7, leaf_storm: 1 },
    gift: { lastClaimDate: '2026-12-01', streakDay: 3 },
  };
}

test('the existing single save becomes player 1, every field kept', async () => {
  const primary = memory();
  const old = oldSave();
  primary.values.set('save', old);
  const store = createSaveStore(primary, memory(), instant);
  const loaded = await store.load();
  expect(loaded).toEqual({ ...old, stickers: {} });
  expect(store.profiles().current).toBe('p1');
  expect(store.profiles().players.map((p) => p.id)).toEqual(['p1', 'p2']);
  // nothing was moved or rewritten by loading
  expect(primary.values.get('save')).toBe(old);
  expect(primary.values.has('profiles')).toBe(false);
});

test('player 2 starts empty and does not touch player 1', async () => {
  const primary = memory();
  primary.values.set('save', oldSave());
  const store = createSaveStore(primary, memory(), instant);
  await store.load();
  const second = await store.switchTo('p2');
  expect(second).toEqual(defaultSave());
  expect(store.profiles().current).toBe('p2');
  expect(stored(primary.values, 'profiles')).toEqual(store.profiles());
  const changed: SaveData = { ...second, best: { meadow: 1 }, stickers: { gloop_berry: '2026-12-18' } };
  store.save(changed);
  await store.idle();
  expect(stored(primary.values, 'save.p2')).toEqual(changed);
  expect((primary.values.get('save') as Record<string, unknown>).best).toEqual({ meadow: 3, lily_pond: 1 });
});

test('switching back finds each player exactly as they left', async () => {
  const primary = memory();
  const store = createSaveStore(primary, memory(), instant);
  const first = await store.load();
  const mine: SaveData = { ...first, best: { meadow: 2 } };
  store.save(mine);
  await store.switchTo('p2');
  const hers: SaveData = { ...defaultSave(), best: { meadow: 3 }, tutorialDone: true };
  store.save(hers);
  expect(await store.switchTo('p1')).toEqual(mine);
  expect(await store.switchTo('p2')).toEqual(hers);
});

test('a write waiting its turn is saved to the player who made it before switching', async () => {
  const primary = memory();
  const waiting: Clock = { now: () => 5, later: () => undefined }; // never fires on its own
  const store = createSaveStore(primary, memory(), waiting);
  await store.load();
  store.save({ ...defaultSave(), best: { meadow: 1 } });
  store.save({ ...defaultSave(), best: { meadow: 2 } });
  await store.switchTo('p2');
  expect((stored(primary.values, 'save') as SaveData).best).toEqual({ meadow: 2 });
});

test('the current player is remembered across launches', async () => {
  const primary = memory();
  const store = createSaveStore(primary, memory(), instant);
  await store.load();
  await store.switchTo('p2');
  const again = createSaveStore(primary, memory(), instant);
  await again.load();
  expect(again.profiles().current).toBe('p2');
});

test('adding players stops at four and keeps the current player', async () => {
  const store = createSaveStore(memory(), memory(), instant);
  await store.load();
  const three = await store.addPlayer();
  expect(three.players.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
  const four = await store.addPlayer();
  expect(four.players).toHaveLength(4);
  expect(canAddPlayer(four)).toBe(false);
  expect((await store.addPlayer()).players).toHaveLength(4);
  expect(four.current).toBe('p1');
  expect(new Set(four.players.map((p) => p.animal)).size).toBe(4);
});

test('a broken save for player 2 gives safe defaults and is kept aside', async () => {
  const primary = memory();
  primary.values.set('save.p2', 'junk');
  const store = createSaveStore(primary, memory(), instant);
  await store.load();
  expect(await store.switchTo('p2')).toEqual(defaultSave());
  expect(primary.values.get('save.p2.corrupt')).toBe('junk');
});

test('broken profile data gives safe defaults with player 1 current', () => {
  for (const raw of [undefined, null, 5, 'x', [], {}, { players: 'no', current: 9 }, { players: [{ id: 'zzz' }], current: 'zzz' }]) {
    const profiles = profilesFrom(raw);
    expect(profiles.current).toBe('p1');
    expect(profiles.players.some((p) => p.id === 'p1')).toBe(true);
  }
  expect(profilesFrom(undefined)).toEqual(defaultProfiles());
});

test('profilesFrom repairs odd entries and drops duplicates', () => {
  const profiles = profilesFrom({
    players: [{ id: 'p3', animal: 'nope', color: 'red' }, { id: 'p3' }, { id: 'p2', animal: 'honey_bee', color: '#112233' }],
    current: 'p3',
  });
  expect(profiles.players.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
  expect(profiles.players[1]).toEqual({ id: 'p2', animal: 'honey_bee', color: '#112233' });
  expect(profiles.players[2]!.color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(profiles.current).toBe('p3');
});

test('switchPlayer ignores unknown players; helpers pick the right key and face', () => {
  const profiles = defaultProfiles();
  expect(switchPlayer(profiles, 'p9')).toBe(profiles);
  expect(switchPlayer(profiles, 'p2').current).toBe('p2');
  expect(currentPlayer(switchPlayer(profiles, 'p2')).id).toBe('p2');
  expect(currentPlayer({ players: profiles.players, current: 'gone' }).id).toBe('p1');
  expect(saveKeyFor('p1')).toBe('save');
  expect(saveKeyFor('p3')).toBe('save.p3');
  expect(addPlayer(addPlayer(addPlayer(profiles))).players).toHaveLength(4);
});
