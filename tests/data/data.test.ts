import { expect, test } from 'vitest';
import enemiesJson from '../../data/enemies.json';
import roundsJson from '../../data/rounds.json';
import towersJson from '../../data/towers.json';
import type { EnemyDef, EnemyMod, EnemyMods } from '../../src/data/schema';
import { loadGameData } from '../../src/data/load';
import { validateGameFiles } from '../../src/data/validators';
import difficultiesJson from '../../data/difficulties.json';
import meadowJson from '../../data/maps/meadow.json';

test('real data loads with the expected counts', () => {
  const data = loadGameData();
  expect(data.towers).toHaveLength(5);
  expect(data.enemies).toHaveLength(17);
  expect(data.rounds).toHaveLength(100);
  expect(data.difficulties).toHaveLength(2);
  expect(data.maps).toHaveLength(10);
  for (const tower of data.towers) {
    expect(tower.upgrades).toHaveLength(9);
  }
  const rbe = Object.fromEntries(data.enemies.map((enemy) => [enemy.id, enemy.rbe]));
  expect(rbe).toEqual({
    berry: 1,
    blueberry: 2,
    lime: 3,
    lemon: 4,
    bubblegum: 5,
    shadow: 11,
    clay: 20,
    jelly_blimp: 230,
    big_berry: 80,
    pumpkin_pudding: 180,
    grape_gulper: 210,
    king_jelly: 100,
    shell_shock: 800,
    spore_splat: 950,
    petal_puff: 800,
    rocky_roll: 1300,
    storm_squish: 350,
  });
});

test('total spawned RBE across the first 40 rounds is 13816 (rounds 41 to 100 came later)', () => {
  const data = loadGameData();
  const byId = data.enemiesById;
  const rbeOf = (id: string, mods: EnemyMods): number => {
    const def = byId.get(id);
    if (!def) throw new Error(id);
    const helmet = mods.helmet === true && def.allowedMods.includes('helmet');
    let total = def.hp * (helmet ? 2 : 1);
    for (const child of def.children) {
      const childDef = byId.get(child.id);
      if (!childDef) throw new Error(child.id);
      const inherited: EnemyMods = {};
      for (const key of Object.keys(mods) as EnemyMod[]) {
        if (mods[key] === true && childDef.allowedMods.includes(key)) inherited[key] = true;
      }
      total += child.count * rbeOf(child.id, inherited);
    }
    return total;
  };
  let total = 0;
  for (const round of data.rounds.filter((entry) => entry.round <= 40)) {
    for (const group of round.groups) {
      total += group.count * rbeOf(group.enemy, group.mods ?? {});
    }
  }
  expect(total).toBe(13816);
});

function filesWith(overrides: {
  towers?: unknown;
  enemies?: unknown;
  rounds?: unknown;
}) {
  return {
    towers: overrides.towers ?? towersJson,
    enemies: overrides.enemies ?? enemiesJson,
    rounds: overrides.rounds ?? roundsJson,
    difficulties: difficultiesJson,
    maps: [{ file: 'data/maps/meadow.json', data: meadowJson }],
  };
}

test('a missing upgrade names the tower file and id', () => {
  const towers = structuredClone(towersJson) as { id: string; upgrades: unknown[] }[];
  const squirrel = towers.find((tower) => tower.id === 'acorn_squirrel');
  if (!squirrel) throw new Error('missing tower');
  squirrel.upgrades.pop();
  expect(() => validateGameFiles(filesWith({ towers }))).toThrow(/data\/towers\.json: acorn_squirrel/);
});

test('an unknown child id names the enemy file and id', () => {
  const enemies = structuredClone(enemiesJson) as EnemyDef[];
  const shadow = enemies.find((enemy) => enemy.id === 'shadow');
  if (!shadow) throw new Error('missing enemy');
  shadow.children = [{ id: 'not_a_gloop', count: 1 }];
  expect(() => validateGameFiles(filesWith({ enemies }))).toThrow(/data\/enemies\.json: shadow/);
});

test('a disallowed mod names the round file and id', () => {
  const rounds = structuredClone(roundsJson) as {
    round: number;
    groups: { enemy: string; count: number; start: number; end: number; mods?: EnemyMods }[];
  }[];
  const round = rounds.find((entry) => entry.round === 1);
  if (!round) throw new Error('missing round');
  round.groups[0]!.mods = { helmet: true };
  expect(() => validateGameFiles(filesWith({ rounds }))).toThrow(/data\/rounds\.json: round 1/);
});

test('a wrong rbe names the enemy file and id', () => {
  const enemies = structuredClone(enemiesJson) as EnemyDef[];
  const berry = enemies.find((enemy) => enemy.id === 'berry');
  if (!berry) throw new Error('missing enemy');
  berry.rbe = 99;
  expect(() => validateGameFiles(filesWith({ enemies }))).toThrow(/data\/enemies\.json: berry/);
});

test('a level that overlaps another map or runs past the rounds is rejected', () => {
  const meadow = structuredClone(meadowJson) as typeof meadowJson;
  const twin = { ...structuredClone(meadow), id: 'twin' };
  twin.level = { ...twin.level, order: 2 };
  const files = filesWith({});
  expect(() => validateGameFiles({ ...files, maps: [...files.maps, { file: 'data/maps/twin.json', data: twin }] })).toThrow(
    /data\/maps\/twin\.json: twin: round 1 belongs to another map too/,
  );
  const long = structuredClone(meadow);
  long.level = { ...long.level, lastRound: 101 };
  expect(() => validateGameFiles({ ...files, maps: [{ file: 'data/maps/meadow.json', data: long }] })).toThrow(/past 100 rounds/);
  const noTheme = structuredClone(meadow) as Record<string, unknown>;
  delete noTheme.theme;
  expect(() => validateGameFiles({ ...files, maps: [{ file: 'data/maps/meadow.json', data: noTheme }] })).toThrow(/meadow/);
});

test.each(['upgradeMult', 'sellRate'])('a difficulty missing %s is rejected', (field) => {
  const difficulties = structuredClone(difficultiesJson) as Record<string, unknown>[];
  delete difficulties[0]![field];
  expect(() => validateGameFiles({ ...filesWith({}), difficulties })).toThrow();
});
