// @ts-nocheck
// Node's file and process types are not installed. This file is a dev report, run with node.
import { readFileSync } from 'node:fs';
import type { DifficultyDef, EnemyDef, EnemyMod, EnemyMods, RoundDef } from '../src/data/schema';

export interface RoundRow {
  round: number;
  count: number;
  rbe: number;
  popSeeds: number;
  spawnSeconds: number;
}

export interface RoundReport {
  rows: RoundRow[];
  rbeTotal: number;
  popSeeds: number;
  seedsIfCleared: number;
}

function readJson<T>(name: string): T {
  const file = new URL(`../data/${name}`, import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8')) as T;
}

function layerHp(def: EnemyDef, helmet: boolean): number {
  const hp = def.isBlimp ? Math.round(def.hp) : def.hp;
  return helmet ? hp * 2 : hp;
}

function inherited(mods: EnemyMods, child: EnemyDef): EnemyMods {
  const next: EnemyMods = {};
  for (const key of Object.keys(mods) as EnemyMod[]) {
    if (mods[key] === true && child.allowedMods.includes(key)) next[key] = true;
  }
  return next;
}

function rbeOf(def: EnemyDef, mods: EnemyMods, byId: ReadonlyMap<string, EnemyDef>): number {
  const helmet = mods.helmet === true;
  let total = layerHp(def, helmet);
  for (const child of def.children) {
    const childDef = byId.get(child.id);
    if (!childDef) continue;
    total += child.count * rbeOf(childDef, inherited(mods, childDef), byId);
  }
  return total;
}

function cashOf(def: EnemyDef, byId: ReadonlyMap<string, EnemyDef>): number {
  let total = def.cash;
  for (const child of def.children) {
    const childDef = byId.get(child.id);
    if (!childDef) continue;
    total += child.count * cashOf(childDef, byId);
  }
  return total;
}

/** One row per round: how many gloops, how tough, how many seeds, how long they spawn. */
export function buildRoundReport(): RoundReport {
  const enemies = readJson<EnemyDef[]>('enemies.json');
  const rounds = readJson<RoundDef[]>('rounds.json');
  const difficulties = readJson<DifficultyDef[]>('difficulties.json');
  const byId = new Map(enemies.map((enemy) => [enemy.id, enemy]));
  const startSeeds = difficulties.find((entry) => entry.id === 'easy')?.startSeeds ?? 0;
  const rows = rounds.map((round) => {
    let count = 0;
    let rbe = 0;
    let popSeeds = 0;
    let spawnSeconds = 0;
    for (const group of round.groups) {
      const def = byId.get(group.enemy);
      if (!def) throw new Error(`data/rounds.json: ${round.round}: unknown enemy ${group.enemy}`);
      count += group.count;
      rbe += group.count * rbeOf(def, group.mods ?? {}, byId);
      popSeeds += group.count * cashOf(def, byId);
      if (group.end > spawnSeconds) spawnSeconds = group.end;
    }
    return { round: round.round, count, rbe, popSeeds, spawnSeconds };
  });
  const rbeTotal = rows.reduce((sum, row) => sum + row.rbe, 0);
  const popSeeds = rows.reduce((sum, row) => sum + row.popSeeds, 0);
  const bonuses = rows.reduce((sum, row) => sum + 100 + row.round, 0);
  return { rows, rbeTotal, popSeeds, seedsIfCleared: startSeeds + popSeeds + bonuses };
}

export function formatRoundReport(report: RoundReport): string {
  const lines = ['round  count  rbe  popSeeds  spawnSeconds'];
  for (const row of report.rows) {
    lines.push(`${row.round}  ${row.count}  ${row.rbe}  ${row.popSeeds}  ${row.spawnSeconds}`);
  }
  lines.push(`rbeTotal ${report.rbeTotal}`);
  lines.push(`popSeeds ${report.popSeeds}`);
  lines.push(`seedsIfCleared ${report.seedsIfCleared}`);
  return lines.join('\n');
}

if (process.argv[1]?.includes('rounds-report')) {
  process.stdout.write(`${formatRoundReport(buildRoundReport())}\n`);
}
