import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import type { RoundDef } from '../../src/data/schema';
import { applyHit } from '../../src/sim/damage';
import { STEP } from '../../src/sim/loop';
import { MOD_HELMET } from '../../src/sim/pools';
import { launchStraight } from '../../src/sim/systems/attack';
import { stepProjectiles } from '../../src/sim/systems/projectile';
import { pickTarget } from '../../src/sim/systems/target';
import type { Hit } from '../../src/sim/types';
import { World } from '../../src/sim/world';
import { validateGameFiles, type RawGameFiles } from '../../src/data/validators';
import enemiesJson from '../../data/enemies.json';
import roundsJson from '../../data/rounds.json';
import towersJson from '../../data/towers.json';
import difficultiesJson from '../../data/difficulties.json';

const data = loadGameData();
const BOSSES = ['big_berry', 'pumpkin_pudding', 'grape_gulper', 'king_jelly'];

const hit = (damage: number): Hit => ({ damage, damageType: 'poke', slowFactor: 1, slowDuration: 0, slowsBlimps: false, blimpBonus: 0, seesSneaky: false });

/** A meadow world whose only round is a short wave followed by this boss. */
function worldWith(boss: string, groups: RoundDef['groups'] = [], options: { hearts?: number; difficulty?: 'easy' | 'normal' } = {}): World {
  const rounds: RoundDef[] = [{ round: 1, groups, boss }];
  const world = new World({ ...data, rounds }, 'meadow', options.difficulty ?? 'easy', { hearts: options.hearts });
  world.dispatch({ type: 'startRound' });
  return world;
}

function run(world: World, seconds: number): void {
  for (let n = 0; n < Math.ceil(seconds / STEP) && world.phase === 'running'; n++) world.tick(STEP);
}

function bossIndex(world: World): number {
  const pool = world.enemies;
  const found = pool.aliveIndices.find((index) => world.enemyList[pool.type[index]!]!.boss);
  if (found === undefined) throw new Error('no boss alive');
  return found;
}

const LATER = ['shell_shock', 'spore_splat', 'petal_puff', 'rocky_roll', 'storm_squish'];

test('data: nine bosses in map order, each with a fixed leak cost below Easy hearts', () => {
  const bosses = [...BOSSES, ...LATER].map((id) => data.enemiesById.get(id)!);
  expect(bosses.map((boss) => boss.boss?.move)).toEqual(['shed', 'hide', 'hop', 'phases', 'shell', 'shed', 'heal', 'dash', 'phases']);
  const easy = data.difficultiesById.get('easy')!;
  const normal = data.difficultiesById.get('normal')!;
  const leaks = bosses.map((boss) => boss.boss!.leakHearts);
  expect([...leaks].sort((a, b) => a - b)).toEqual(leaks);
  for (const leak of leaks) expect(leak).toBeLessThan(Math.min(easy.lives, normal.lives));
  expect([10, 20, 30, 40].map((round) => data.roundsByNumber.get(round)?.boss)).toEqual(BOSSES);
  expect([60, 70, 80, 90, 100].map((round) => data.roundsByNumber.get(round)?.boss)).toEqual(LATER);
  expect(data.rounds.filter((round) => round.boss).length).toBe(9);
});

test('the boss rush: rounds 41 to 50 bring the four earlier bosses back, one or two at a time, and all four on round 50', () => {
  const rush = data.rounds.filter((round) => round.round >= 41 && round.round <= 50);
  const ids = (round: RoundDef): string[] => (round.bosses ?? []).map((entry) => entry.id);
  expect(rush.filter((round) => ids(round).length === 1).length).toBeGreaterThanOrEqual(3);
  expect(rush.filter((round) => ids(round).length === 2).length).toBeGreaterThanOrEqual(2);
  const finale = data.roundsByNumber.get(50)!;
  expect(ids(finale)).toEqual(BOSSES);
  const delays = finale.bosses!.map((entry) => entry.delay);
  expect([...delays].sort((a, b) => a - b)).toEqual(delays);
  expect(new Set(delays).size).toBe(4);
  for (const round of rush) expect(round.boss).toBeUndefined();
});

test('several bosses in one round arrive one after another, each after its own delay, and the round waits for all of them', () => {
  const rounds: RoundDef[] = [
    { round: 1, groups: [{ enemy: 'berry', count: 2, start: 0, end: 1 }], bosses: [{ id: 'big_berry', delay: 0 }, { id: 'pumpkin_pudding', delay: 5 }] },
  ];
  const world = new World({ ...data, rounds }, 'meadow', 'normal');
  world.dispatch({ type: 'startRound' });
  const seen = (): string[] => world.events.filter((event) => event.type === 'bossSpawned').map((event) => (event.type === 'bossSpawned' ? event.enemyId : ''));
  run(world, 0.5);
  expect(seen()).toEqual([]);
  run(world, 1);
  expect(seen()).toEqual(['big_berry']);
  run(world, 4);
  expect(seen()).toEqual(['big_berry']);
  run(world, 1.5);
  expect(seen()).toEqual(['big_berry', 'pumpkin_pudding']);
  // Clear the board of everything but one boss: the round is still running until both are gone.
  const pool = world.enemies;
  for (const index of [...pool.aliveIndices]) if (world.enemyList[pool.type[index]!]!.id === 'big_berry') pool.free(index);
  world.tick(STEP);
  expect(world.phase).toBe('running');
  for (const index of [...pool.aliveIndices]) pool.free(index);
  world.tick(STEP);
  expect(world.events.some((event) => event.type === 'roundEnded')).toBe(true);
});

test('a round names boss or bosses, never both, and every entry must be a boss', () => {
  const maps = data.maps.map((map) => ({ file: `data/maps/${map.id}.json`, data: map }));
  const raw = (rounds: unknown): RawGameFiles => ({ towers: towersJson, enemies: enemiesJson, rounds, difficulties: difficultiesJson, maps });
  const change = (fn: (round: RoundDef) => RoundDef): unknown => (roundsJson as RoundDef[]).map((round) => (round.round === 50 ? fn(round) : round));
  expect(() => validateGameFiles(raw(change((round) => ({ ...round, boss: 'big_berry' }))))).toThrow(/not both/);
  expect(() => validateGameFiles(raw(change((round) => ({ ...round, bosses: [{ id: 'berry', delay: 0 }] }))))).toThrow(/not a boss/);
});

test('Shell Shock pulls into its shell for a few seconds: still there and still hit, but nothing hurts it', () => {
  const def = data.enemiesById.get('shell_shock')!;
  const boss = def.boss!;
  if (boss.move !== 'shell') throw new Error('not a shell boss');
  const world = worldWith('shell_shock', [], { difficulty: 'normal' });
  run(world, boss.arrivalDelay + boss.interval + 0.1);
  const pool = world.enemies;
  const index = bossIndex(world);
  expect(pool.bossActive[index]).toBe(1);
  expect(world.events.some((event) => event.type === 'bossMove' && event.move === 'shell')).toBe(true);
  const before = pool.hp[index]!;
  applyHit(world, index, hit(50));
  expect(pool.hp[index]).toBe(before);
  // It can still be picked as a target (it is visible and targetable)...
  const squirrel = world.towersById.get('acorn_squirrel')!;
  expect(pickTarget(world, pool.x[index]!, pool.y[index]!, 200, 'first', 'poke', false, world.hash, [])).toBeGreaterThanOrEqual(0);
  void squirrel;
  run(world, boss.shellSeconds);
  expect(pool.bossActive[index]).toBe(0);
  expect(world.events.some((event) => event.type === 'bossMove' && event.move === 'unshell')).toBe(true);
  applyHit(world, index, hit(50));
  expect(pool.hp[index]).toBe(before - 50);
});

test('Spore Splat sheds little limes like Big Berry, on its own timer', () => {
  const def = data.enemiesById.get('spore_splat')!;
  const boss = def.boss!;
  if (boss.move !== 'shed') throw new Error('not a shedder');
  expect(boss.gloop).toBe('lime');
  const world = worldWith('spore_splat', [], { difficulty: 'normal' });
  run(world, boss.arrivalDelay + boss.interval + 0.05);
  const limes = world.events.filter((event) => event.type === 'enemySpawned' && event.enemyId === 'lime').length;
  expect(limes).toBeGreaterThanOrEqual(boss.minCount);
  expect(limes).toBeLessThanOrEqual(boss.maxCount);
  expect(world.events.some((event) => event.type === 'bossMove' && event.move === 'shed' && event.enemyId === 'spore_splat')).toBe(true);
});

test('Petal Puff heals a slice of its health every interval, and never past full', () => {
  const def = data.enemiesById.get('petal_puff')!;
  const boss = def.boss!;
  if (boss.move !== 'heal') throw new Error('not a healer');
  const world = worldWith('petal_puff', [], { difficulty: 'normal' });
  run(world, boss.arrivalDelay + 0.1);
  const pool = world.enemies;
  const index = bossIndex(world);
  // At full health nothing happens.
  run(world, boss.interval + 0.05);
  expect(pool.hp[index]).toBe(def.hp);
  expect(world.events.some((event) => event.type === 'bossMove' && event.move === 'heal')).toBe(false);
  applyHit(world, index, hit(200));
  expect(pool.hp[index]).toBe(def.hp - 200);
  run(world, boss.interval);
  expect(pool.hp[index]).toBeCloseTo(def.hp - 200 + def.hp * boss.healFraction, 3);
  expect(world.events.some((event) => event.type === 'bossMove' && event.move === 'heal')).toBe(true);
  pool.hp[index] = def.hp - 1;
  run(world, boss.interval);
  expect(pool.hp[index]).toBe(def.hp);
});

test('Rocky Roll rolls at multiplied speed for a short time every interval, then slows back down', () => {
  const def = data.enemiesById.get('rocky_roll')!;
  const boss = def.boss!;
  if (boss.move !== 'dash') throw new Error('not a roller');
  const world = worldWith('rocky_roll', [], { difficulty: 'easy' });
  run(world, boss.arrivalDelay + 0.5);
  const pool = world.enemies;
  const index = bossIndex(world);
  const walked = (seconds: number): number => {
    const from = pool.distance[index]!;
    run(world, seconds);
    return pool.distance[index]! - from;
  };
  const slow = walked(1);
  expect(slow).toBeCloseTo(def.speed, 0);
  run(world, boss.interval - 1.5 + 0.05);
  expect(pool.bossActive[index]).toBe(1);
  expect(world.events.some((event) => event.type === 'bossMove' && event.move === 'dash')).toBe(true);
  const fast = walked(1);
  expect(fast).toBeGreaterThan(slow * (boss.dashSpeedMult - 0.3));
  run(world, boss.dashSeconds);
  expect(pool.bossActive[index]).toBe(0);
  expect(world.events.some((event) => event.type === 'bossMove' && event.move === 'dashEnd')).toBe(true);
});

test('Storm Squish: the cloud (a helmet) breaks, the boss splits and summons gloops, then carries on at normal toughness', () => {
  const def = data.enemiesById.get('storm_squish')!;
  const boss = def.boss!;
  if (boss.move !== 'phases') throw new Error('not a phases boss');
  const world = worldWith('storm_squish', [], { difficulty: 'normal' });
  run(world, boss.arrivalDelay + 0.5);
  const pool = world.enemies;
  const index = bossIndex(world);
  expect((pool.mods[index]! & MOD_HELMET) !== 0).toBe(true);
  expect(pool.hp[index]).toBe(def.hp * 2);
  applyHit(world, index, hit(def.hp * 2));
  expect((pool.mods[index]! & MOD_HELMET) !== 0).toBe(false);
  expect(pool.hp[index]).toBe(def.hp);
  expect(world.events.filter((event) => event.type === 'bossMove' && event.move === 'phase')).toHaveLength(1);
  expect(world.events.filter((event) => event.type === 'enemySpawned' && event.enemyId === boss.summon)).toHaveLength(boss.summonCount ?? 1);
  expect(boss.summonCount).toBeGreaterThanOrEqual(2);
});

test('the four earlier bosses still behave as they did', () => {
  expect(BOSSES.map((id) => data.enemiesById.get(id)!.boss!.move)).toEqual(['shed', 'hide', 'hop', 'phases']);
});

test('the boss walks in together with the last group (halfway through its spawn span plus the delay), and the round waits for it', () => {
  const world = worldWith('big_berry', [{ enemy: 'berry', count: 3, start: 0, end: 2 }]);
  const def = data.enemiesById.get('big_berry')!.boss!;
  const arrival = 2 * def.joinsLastGroupAt + def.arrivalDelay;
  run(world, arrival - 0.2);
  expect(world.events.some((event) => event.type === 'bossSpawned')).toBe(false);
  run(world, 0.4);
  expect(world.events.filter((event) => event.type === 'bossSpawned')).toHaveLength(1);
  // Pop everything but the boss: the round is still running.
  const pool = world.enemies;
  for (const index of [...pool.aliveIndices]) if (!world.enemyList[pool.type[index]!]!.boss) pool.free(index);
  world.tick(STEP);
  expect(world.phase).toBe('running');
  expect(world.events.some((event) => event.type === 'roundEnded')).toBe(false);
});

test('beating the boss ends the round; on the last round of the map that is victory', () => {
  const world = worldWith('big_berry');
  world.round = world.lastRound;
  run(world, 2.5);
  const boss = bossIndex(world);
  applyHit(world, boss, hit(100_000));
  expect(world.events.some((event) => event.type === 'enemyPopped' && event.enemyId === 'big_berry')).toBe(true);
  expect(world.enemies.count).toBe(0);
  world.tick(STEP);
  expect(world.events.filter((event) => event.type === 'victory')).toHaveLength(1);
  expect(world.phase).toBe('victory');
});

test('boss hp: Easy scales it like a blimp, Normal does not', () => {
  const def = data.enemiesById.get('big_berry')!;
  const easy = worldWith('big_berry');
  run(easy, 2.5);
  expect(easy.enemies.hp[bossIndex(easy)]).toBe(Math.round(def.hp * 0.7));
  const normal = worldWith('big_berry', [], { difficulty: 'normal' });
  run(normal, 2.5);
  expect(normal.enemies.hp[bossIndex(normal)]).toBe(def.hp);
});

test('Big Berry sheds two or three berry gloops onto the road on a timer', () => {
  const def = data.enemiesById.get('big_berry')!.boss!;
  if (def.move !== 'shed') throw new Error('not a shedder');
  const world = worldWith('big_berry');
  run(world, 2 + def.interval - 0.1);
  expect(world.events.filter((event) => event.type === 'bossMove')).toHaveLength(0);
  run(world, 0.2);
  const moves = world.events.filter((event) => event.type === 'bossMove');
  expect(moves).toHaveLength(1);
  const berries = world.events.filter((event) => event.type === 'enemySpawned' && event.enemyId === 'berry');
  expect(berries.length).toBeGreaterThanOrEqual(def.minCount);
  expect(berries.length).toBeLessThanOrEqual(def.maxCount);
  // Same seed, same berries.
  const again = worldWith('big_berry');
  run(again, 2 + def.interval + 0.1);
  expect(again.events.filter((event) => event.type === 'enemySpawned' && event.enemyId === 'berry')).toHaveLength(berries.length);
});

test('Pumpkin Pudding hides under leaves: untargetable, takes no damage, keeps walking slowly, then pops out', () => {
  const def = data.enemiesById.get('pumpkin_pudding')!;
  const boss = def.boss!;
  if (boss.move !== 'hide') throw new Error('not a hider');
  const world = worldWith('pumpkin_pudding');
  run(world, boss.arrivalDelay + boss.interval + 0.05);
  const index = bossIndex(world);
  const pool = world.enemies;
  expect(pool.hidden[index]).toBe(1);
  expect(world.events.some((event) => event.type === 'bossMove' && event.move === 'hide')).toBe(true);
  const hp = pool.hp[index]!;
  const start = pool.distance[index]!;
  const spot = [pool.x[index]!, pool.y[index]!] as const;
  // Nobody can pick it, a shot flies straight through, and a direct hit does nothing.
  world.hash.rebuild(pool);
  expect(pickTarget(world, spot[0], spot[1], 400, 'first', 'poke', false, world.hash, [])).toBe(-1);
  applyHit(world, index, hit(50));
  const squirrel = world.towersById.get('acorn_squirrel')!.baseAttack;
  launchStraight(world, { ...squirrel, damage: 50 }, spot[0] - 40, spot[1], 0);
  for (let n = 0; n < 10; n++) {
    world.hash.rebuild(pool);
    stepProjectiles(world, STEP);
  }
  expect(pool.hp[index]).toBe(hp);
  run(world, 1);
  const walked = pool.distance[index]! - start;
  expect(walked).toBeGreaterThan(0);
  expect(walked).toBeLessThan(def.speed * 1.1 * boss.hiddenSpeedMult);
  // Then it pops out and can be hurt again.
  run(world, boss.hideSeconds);
  expect(pool.hidden[index]).toBe(0);
  expect(world.events.some((event) => event.type === 'bossMove' && event.move === 'reveal')).toBe(true);
  world.hash.rebuild(pool);
  expect(pickTarget(world, pool.x[index]!, pool.y[index]!, 400, 'first', 'poke', false, world.hash, [])).toBe(index);
  applyHit(world, index, hit(50));
  expect(pool.hp[index]).toBe(hp - 50);
});

test('Grape Gulper hops a fixed distance along the road, instantly', () => {
  const def = data.enemiesById.get('grape_gulper')!;
  const boss = def.boss!;
  if (boss.move !== 'hop') throw new Error('not a hopper');
  const world = worldWith('grape_gulper');
  run(world, boss.arrivalDelay + boss.interval - 0.1);
  const index = bossIndex(world);
  const before = world.enemies.distance[index]!;
  run(world, 0.1 + STEP);
  const after = world.enemies.distance[index]!;
  const walk = def.speed * 1.0 * 0.2;
  expect(after - before).toBeGreaterThan(boss.hopDistance);
  expect(after - before).toBeLessThan(boss.hopDistance + walk);
  const move = world.events.find((event) => event.type === 'bossMove');
  expect(move).toMatchObject({ move: 'hop', enemyId: 'grape_gulper' });
  expect(move?.type === 'bossMove' && Math.hypot(move.toX - move.x, move.toY - move.y)).toBeGreaterThan(50);
});

test('King Jelly: helmet doubles phase one, then it breaks, a Jelly Blimp appears, and phase two is normal', () => {
  const def = data.enemiesById.get('king_jelly')!;
  const world = worldWith('king_jelly', [], { difficulty: 'normal' });
  run(world, 2.5);
  const pool = world.enemies;
  const index = bossIndex(world);
  const uid = pool.uid[index]!;
  expect((pool.mods[index]! & MOD_HELMET) !== 0).toBe(true);
  expect(pool.hp[index]).toBe(def.hp * 2);
  applyHit(world, index, hit(def.hp * 2 - 1));
  expect(pool.hp[index]).toBe(1);
  expect(world.enemies.count).toBe(1);
  applyHit(world, index, hit(1));
  expect(pool.uid[index]).toBe(uid);
  expect((pool.mods[index]! & MOD_HELMET) !== 0).toBe(false);
  expect(pool.hp[index]).toBe(def.hp);
  expect(world.events.filter((event) => event.type === 'bossMove' && event.move === 'phase')).toHaveLength(1);
  expect(world.events.filter((event) => event.type === 'enemySpawned' && event.enemyId === 'jelly_blimp')).toHaveLength(1);
  expect(world.events.some((event) => event.type === 'enemyPopped' && event.enemyId === 'king_jelly')).toBe(false);
  expect(world.enemies.count).toBe(2);
  // The King pops for real only now.
  applyHit(world, index, hit(def.hp));
  expect(world.events.some((event) => event.type === 'enemyPopped' && event.enemyId === 'king_jelly')).toBe(true);
});

test('a boss that leaks costs its fixed hearts, however hurt it is, and is not an instant loss on Easy', () => {
  for (const id of [...BOSSES, ...LATER]) {
    const boss = data.enemiesById.get(id)!.boss!;
    const world = worldWith(id);
    run(world, boss.arrivalDelay + 0.1);
    const index = bossIndex(world);
    world.enemies.hp[index] = 1;
    world.enemies.distance[index] = world.path.length - 1;
    world.tick(0.1);
    run(world, 0.1);
    const leak = world.events.find((event) => event.type === 'enemyLeaked' && event.enemyId === id);
    expect(leak).toMatchObject({ hearts: boss.leakHearts });
    expect(world.hearts).toBe(200 - boss.leakHearts);
    expect(world.phase).not.toBe('defeat');
  }
});

test('boss rounds still play when the boss is left out (old rounds are unchanged)', () => {
  const world = new World({ ...data, rounds: [{ round: 1, groups: [] }] }, 'meadow', 'easy');
  world.dispatch({ type: 'startRound' });
  world.tick(STEP);
  expect(world.phase).toBe('idle');
});

test('the validator rejects a round whose boss is not a boss, and a boss that breaks the rules', () => {
  const maps = data.maps.map((map) => ({ file: `data/maps/${map.id}.json`, data: map }));
  const raw = (enemies: unknown, rounds: unknown): RawGameFiles => ({ towers: towersJson, enemies, rounds, difficulties: difficultiesJson, maps });
  expect(() => validateGameFiles(raw(enemiesJson, roundsJson))).not.toThrow();
  const rounds = (roundsJson as RoundDef[]).map((round) => (round.round === 10 ? { ...round, boss: 'berry' } : round));
  expect(() => validateGameFiles(raw(enemiesJson, rounds))).toThrow(/not a boss/);
  const withKids = (enemiesJson as { id: string }[]).map((enemy) =>
    enemy.id === 'big_berry' ? { ...enemy, children: [{ id: 'berry', count: 1 }], rbe: 81 } : enemy,
  );
  expect(() => validateGameFiles(raw(withKids, roundsJson))).toThrow(/no children/);
});
