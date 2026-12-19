import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { powerupRefusal, previewTargets } from '../../src/sim/systems/powerups';
import { spawnOne } from '../../src/sim/systems/spawn';
import { awardWin } from '../../src/save/earn';
import { earnFromBoss } from '../../src/sim/earn';
import { mulberry32 } from '../../src/sim/rng';
import { defaultPowerups } from '../../src/save/powerups';
import { World } from '../../src/sim/world';

const data = loadGameData();
const quiet = { ...data, rounds: data.rounds.map((r) => ({ round: r.round, groups: [] })) };
const items = data.powerups.items;

function placedUid(w: World): number {
  const result = w.dispatch({ type: 'placeTower', towerId: data.towers[0]!.id, x: 500, y: 360 });
  if (!result.ok || result.towerUid === undefined) throw new Error('could not place');
  return result.towerUid;
}

function fresh(): World {
  return new World(quiet, 'meadow', 'easy');
}
function running(): World {
  const w = fresh();
  w.dispatch({ type: 'startRound' });
  return w;
}

test('each power-up is refused with its own reason when it cannot help, and the backpack is untouched', () => {
  for (const item of items) {
    const idle = fresh();
    const expectIdle = item.effect === 'slow' || item.effect === 'popAll' ? 'not_running' : item.effect === 'hearts' ? 'not_needed' : item.effect === 'maxFriend' ? 'not_needed' : null;
    expect(powerupRefusal(idle, item.id), `${item.id} idle`).toBe(expectIdle);
    const before = idle.backpack[item.id];
    const result = idle.dispatch({ type: 'usePowerup', powerupId: item.id, towerUid: 1234 });
    if (expectIdle) {
      expect(result.ok, `${item.id} refused`).toBe(false);
      expect(idle.backpack[item.id]).toBe(before);
    }
  }
});

test('with nothing left every power-up says none_left, and a finished game says game_over', () => {
  for (const item of items) {
    const w = running();
    w.backpack[item.id] = 0;
    expect(powerupRefusal(w, item.id)).toBe('none_left');
    expect(w.dispatch({ type: 'usePowerup', powerupId: item.id })).toEqual({ ok: false, reason: 'none_left' });
    const over = running();
    over.phase = 'defeat';
    expect(powerupRefusal(over, item.id)).toBe('game_over');
    over.phase = 'victory';
    expect(powerupRefusal(over, item.id)).toBe('game_over');
  }
  expect(powerupRefusal(running(), 'bogus')).toBe('unknown_powerup');
});

test('with something to act on, every power-up previews its targets and then works exactly once', () => {
  for (const item of items) {
    const w = running();
    const squirrel = placedUid(w);
    for (let n = 0; n < 3; n++) spawnOne(w, 'berry', {}, 100 + n * 50);
    w.hearts = w.startHearts - 10;
    const targets = previewTargets(w, item.id);
    if (item.effect === 'slow' || item.effect === 'popAll') expect(targets).toHaveLength(3);
    if (item.effect === 'maxFriend') expect(targets).toEqual([squirrel]);
    if (item.effect === 'seeds' || item.effect === 'hearts') expect(targets).toEqual([]);
    expect(powerupRefusal(w, item.id)).toBeNull();
    const have = w.backpack[item.id]!;
    expect(w.dispatch({ type: 'usePowerup', powerupId: item.id, towerUid: squirrel })).toEqual({ ok: true });
    expect(w.backpack[item.id]).toBe(have - 1);
    expect(w.events.filter((e) => e.type === 'powerupUsed')).toHaveLength(1);
  }
});

test('Golden Acorn is refused for a friend that is already maxed, and the item is kept', () => {
  const acorn = items.find((i) => i.effect === 'maxFriend')!;
  const w = running();
  const placed = placedUid(w);
  expect(w.dispatch({ type: 'usePowerup', powerupId: acorn.id, towerUid: placed }).ok).toBe(true);
  w.backpack[acorn.id] = 2;
  const have = w.backpack[acorn.id]!;
  expect(w.dispatch({ type: 'usePowerup', powerupId: acorn.id, towerUid: placed })).toEqual({ ok: false, reason: 'not_needed' });
  expect(w.dispatch({ type: 'usePowerup', powerupId: acorn.id, towerUid: 999 })).toEqual({ ok: false, reason: 'unknown_tower' });
  expect(w.backpack[acorn.id]).toBe(have);
  expect(powerupRefusal(w, acorn.id)).toBe('not_needed');
});

test('earning adds to the backpack with no limit and the same seed gives the same prizes', () => {
  const ids = items.map((i) => i.id);
  const big = Object.fromEntries(ids.map((id) => [id, 1000]));
  const a = awardWin(big, { newBest: true }, mulberry32(11));
  const b = awardWin(big, { newBest: true }, mulberry32(11));
  expect(a).toEqual(b);
  expect(a.won).toHaveLength(data.powerups.earn.mapWin + data.powerups.earn.newBest);
  expect(Object.values(a.backpack).reduce((s, n) => s + n, 0)).toBe(5000 + a.won.length);
  expect(awardWin(defaultPowerups(), { newBest: false }, mulberry32(1)).won).toHaveLength(data.powerups.earn.mapWin);
  for (const id of a.won) expect(ids).toContain(id);
});

test('over many wins every power-up gets earned now and then', () => {
  const rng = mulberry32(5);
  const seen = new Set<string>();
  for (let n = 0; n < 100; n++) for (const id of awardWin({}, { newBest: true }, rng).won) seen.add(id);
  expect(seen.size).toBe(items.length);
});

test('a boss drop lands in the backpack, announces itself where the boss popped, and repeats exactly with the seed', () => {
  const run = (seed: number) => {
    const w = new World(quiet, 'meadow', 'easy', { seed });
    earnFromBoss(w, 321, 123);
    return w;
  };
  const w = run(4);
  const events = w.events.filter((e) => e.type === 'powerupEarned');
  expect(events).toHaveLength(data.powerups.earn.bossDrop);
  expect(events[0]).toMatchObject({ x: 321, y: 123 });
  expect(Object.values(w.backpack).reduce((s, n) => s + n, 0)).toBe(items.length * data.powerups.startCount + data.powerups.earn.bossDrop);
  expect(run(4).backpack).toEqual(w.backpack);
});
