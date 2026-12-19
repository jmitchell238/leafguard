import { z } from 'zod';
import type {
  DifficultyDef,
  EnemyDef,
  EnemyMod,
  MapDef,
  RoundDef,
  TowerDef,
} from './schema';

const damageType = z.enum(['poke', 'boom', 'chill', 'zap', 'sticky']);
const enemyMod = z.enum(['sneaky', 'bouncy', 'helmet']);
const attackStat = z.enum([
  'damage',
  'pierce',
  'rate',
  'range',
  'projectileSpeed',
  'count',
  'spreadDeg',
  'splashRadius',
  'slowFactor',
  'slowDuration',
  'blimpBonus',
  'seesSneaky',
  'slowsBlimps',
]);

const point = z.tuple([z.number(), z.number()]);

const attackSchema = z.object({
  kind: z.enum(['straight', 'arc', 'ring', 'pulse']),
  projectile: z.string(),
  damage: z.number(),
  pierce: z.number(),
  rate: z.number(),
  range: z.number(),
  projectileSpeed: z.number(),
  damageType,
  count: z.number(),
  spreadDeg: z.number(),
  splashRadius: z.number(),
  slowFactor: z.number(),
  slowDuration: z.number(),
  blimpBonus: z.number(),
  seesSneaky: z.boolean(),
  slowsBlimps: z.boolean(),
});

const upgradeSchema = z.object({
  id: z.string(),
  name: z.string(),
  say: z.string(),
  path: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  cost: z.number(),
  description: z.string(),
  effects: z.array(
    z.object({
      op: z.enum(['add', 'mul', 'set']),
      stat: attackStat,
      value: z.union([z.number(), z.boolean()]),
    }),
  ),
});

const towerSchema = z.object({
  id: z.string(),
  name: z.string(),
  say: z.string(),
  category: z.enum(['quick', 'heavy', 'wonder', 'helper']),
  description: z.string(),
  cost: z.number(),
  footprint: z.number(),
  placement: z.enum(['land', 'water', 'both']),
  color: z.string(),
  baseAttack: attackSchema,
  pathNames: z.tuple([z.string(), z.string(), z.string()]),
  upgrades: z.array(upgradeSchema),
});

const bossBase = {
  leakHearts: z.number().int().min(1),
  arrivalDelay: z.number().min(0),
  joinsLastGroupAt: z.number().min(0).max(1),
};
const bossSchema = z.discriminatedUnion('move', [
  z.object({
    ...bossBase,
    move: z.literal('shed'),
    interval: z.number().positive(),
    gloop: z.string(),
    minCount: z.number().int().min(1),
    maxCount: z.number().int().min(1),
  }),
  z.object({
    ...bossBase,
    move: z.literal('hide'),
    interval: z.number().positive(),
    hideSeconds: z.number().positive(),
    hiddenSpeedMult: z.number().min(0),
  }),
  z.object({ ...bossBase, move: z.literal('hop'), interval: z.number().positive(), hopDistance: z.number().positive() }),
  z.object({ ...bossBase, move: z.literal('phases'), summon: z.string(), summonCount: z.number().int().min(1).optional() }),
  z.object({ ...bossBase, move: z.literal('shell'), interval: z.number().positive(), shellSeconds: z.number().positive() }),
  z.object({ ...bossBase, move: z.literal('heal'), interval: z.number().positive(), healFraction: z.number().positive().max(1) }),
  z.object({
    ...bossBase,
    move: z.literal('dash'),
    interval: z.number().positive(),
    dashSeconds: z.number().positive(),
    dashSpeedMult: z.number().min(1),
  }),
]);

const enemySchema = z.object({
  id: z.string(),
  name: z.string(),
  hp: z.number(),
  speed: z.number(),
  radius: z.number(),
  cash: z.number(),
  rbe: z.number(),
  isBlimp: z.boolean(),
  children: z.array(z.object({ id: z.string(), count: z.number() })),
  immune: z.array(damageType),
  allowedMods: z.array(enemyMod),
  regrowInto: z.string().nullable(),
  color: z.string(),
  boss: bossSchema.optional(),
});

const roundSchema = z.object({
  round: z.number(),
  groups: z.array(
    z.object({
      enemy: z.string(),
      count: z.number(),
      start: z.number(),
      end: z.number(),
      mods: z
        .object({
          sneaky: z.literal(true).optional(),
          bouncy: z.literal(true).optional(),
          helmet: z.literal(true).optional(),
        })
        .optional(),
    }),
  ),
  boss: z.string().optional(),
  bosses: z.array(z.object({ id: z.string(), delay: z.number().min(0) })).min(1).optional(),
  hint: z.string().optional(),
});

const difficultySchema = z.object({
  id: z.union([z.literal('easy'), z.literal('normal')]),
  name: z.string(),
  lives: z.number(),
  startSeeds: z.number(),
  priceMult: z.number(),
  upgradeMult: z.number().positive(),
  sellRate: z.number().min(0).max(1),
  speedMult: z.number(),
  blimpHpMult: z.number(),
  firstRound: z.number(),
  lastRound: z.number(),
});

const mapSchema = z.object({
  id: z.string(),
  name: z.string(),
  difficulty: z.enum(['starter', 'medium', 'tricky', 'expert']),
  theme: z.enum(['meadow', 'autumn', 'pond', 'snow', 'twilight', 'beach', 'mushroom', 'orchard', 'canyon', 'cloud']),
  level: z.object({
    order: z.number().int().min(1),
    firstRound: z.number().int().min(1),
    lastRound: z.number().int().min(1),
    startSeeds: z.union([
      z.number().int().min(0),
      z.object({ easy: z.number().int().min(0), normal: z.number().int().min(0) }),
    ]),
  }),
  background: z.string(),
  overlay: z.string(),
  world: z.object({ width: z.number(), height: z.number() }),
  playArea: z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
  }),
  trackWidth: z.number(),
  paths: z.array(
    z.object({
      id: z.number(),
      tension: z.number(),
      points: z.array(point),
    }),
  ),
  blockers: z.array(
    z.object({
      id: z.string(),
      kind: z.enum(['tree', 'rock', 'pond']),
      polygon: z.array(point),
    }),
  ),
  water: z.array(z.array(point)),
  treehouse: z.object({ x: z.number(), y: z.number() }),
});

export interface RawGameFiles {
  towers: unknown;
  enemies: unknown;
  rounds: unknown;
  difficulties: unknown;
  maps: { file: string; data: unknown }[];
}

export interface ValidGameFiles {
  towers: TowerDef[];
  enemies: EnemyDef[];
  rounds: RoundDef[];
  difficulties: DifficultyDef[];
  maps: MapDef[];
}

function fail(file: string, id: string, message: string): never {
  throw new Error(`${file}: ${id}: ${message}`);
}

function parse<T>(file: string, id: string, schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    fail(file, id, result.error.issues.map((issue) => issue.message).join('; '));
  }
  return result.data;
}

/** Validate one map on its own with the same rules as the files in data/maps (the Daily Surprise map is built in code). */
export function validateMapDef(raw: unknown, roundCount: number): MapDef {
  const map = parse(`generated map`, 'map', mapSchema, raw);
  checkMaps([map], roundCount);
  return map;
}

/** Validate one copy of the game files. Throws an error naming the file and id. */
export function validateGameFiles(raw: RawGameFiles): ValidGameFiles {
  const towers = parse('data/towers.json', 'towers', z.array(towerSchema), raw.towers);
  const enemies = parse('data/enemies.json', 'enemies', z.array(enemySchema), raw.enemies);
  const rounds = parse('data/rounds.json', 'rounds', z.array(roundSchema), raw.rounds);
  const difficulties = parse(
    'data/difficulties.json',
    'difficulties',
    z.array(difficultySchema),
    raw.difficulties,
  );
  const maps = raw.maps.map((entry) => parse(entry.file, 'map', mapSchema, entry.data));

  checkTowers(towers);
  checkEnemies(enemies);
  checkRounds(rounds, enemies);
  checkMaps(maps, rounds.length);
  checkDifficulties(difficulties, rounds.length);
  return { towers, enemies, rounds, difficulties, maps };
}

function checkTowers(towers: TowerDef[]): void {
  const file = 'data/towers.json';
  const ids = new Set<string>();
  for (const tower of towers) {
    if (ids.has(tower.id)) fail(file, tower.id, 'duplicate id');
    ids.add(tower.id);
    if (tower.upgrades.length !== 9) {
      fail(file, tower.id, `expected 9 upgrades, found ${tower.upgrades.length}`);
    }
    const seen = new Set<string>();
    for (const upgrade of tower.upgrades) {
      const key = `${upgrade.path}:${upgrade.tier}`;
      if (seen.has(key)) fail(file, tower.id, `duplicate upgrade ${key}`);
      seen.add(key);
      for (const effect of upgrade.effects) {
        if (!attackStat.safeParse(effect.stat).success) {
          fail(file, tower.id, `bad upgrade stat ${effect.stat}`);
        }
      }
    }
    for (const path of [0, 1, 2] as const) {
      for (const tier of [1, 2, 3] as const) {
        if (!seen.has(`${path}:${tier}`)) {
          fail(file, tower.id, `missing upgrade path ${path} tier ${tier}`);
        }
      }
    }
  }
}

function checkEnemies(enemies: EnemyDef[]): void {
  const file = 'data/enemies.json';
  const byId = new Map<string, EnemyDef>();
  for (const enemy of enemies) {
    if (byId.has(enemy.id)) fail(file, enemy.id, 'duplicate id');
    byId.set(enemy.id, enemy);
  }
  for (const enemy of enemies) {
    for (const child of enemy.children) {
      if (!byId.has(child.id)) fail(file, enemy.id, `unknown child id ${child.id}`);
    }
    const boss = enemy.boss;
    if (boss) {
      if (enemy.children.length > 0) fail(file, enemy.id, 'a boss has no children');
      if (enemy.regrowInto !== null) fail(file, enemy.id, 'a boss does not regrow');
      if (enemy.allowedMods.some((mod) => mod !== 'helmet')) fail(file, enemy.id, 'a boss allows only the helmet mod');
      const named = boss.move === 'shed' ? boss.gloop : boss.move === 'phases' ? boss.summon : null;
      if (named !== null && !byId.has(named)) fail(file, enemy.id, `unknown boss gloop ${named}`);
      if (boss.move === 'shed' && boss.minCount > boss.maxCount) fail(file, enemy.id, 'minCount is above maxCount');
      if (boss.move === 'phases' && !enemy.allowedMods.includes('helmet')) fail(file, enemy.id, 'a phases boss needs the helmet mod');
    }
    if (enemy.regrowInto !== null && !byId.has(enemy.regrowInto)) {
      fail(file, enemy.id, `unknown regrowInto ${enemy.regrowInto}`);
    }
    let expected = enemy.hp;
    for (const child of enemy.children) {
      const childDef = byId.get(child.id);
      if (!childDef) continue;
      expected += child.count * childDef.rbe;
    }
    if (enemy.rbe !== expected) {
      fail(file, enemy.id, `rbe ${enemy.rbe} should be ${expected}`);
    }
  }
  const visiting = new Set<string>();
  const done = new Set<string>();
  const visit = (id: string): void => {
    if (done.has(id)) return;
    if (visiting.has(id)) fail(file, id, 'cycle in children');
    visiting.add(id);
    const enemy = byId.get(id);
    if (enemy) {
      for (const child of enemy.children) visit(child.id);
    }
    visiting.delete(id);
    done.add(id);
  };
  for (const enemy of enemies) visit(enemy.id);
}

function checkRounds(rounds: RoundDef[], enemies: EnemyDef[]): void {
  const file = 'data/rounds.json';
  const byId = new Map(enemies.map((enemy) => [enemy.id, enemy]));
  const numbers = rounds.map((round) => round.round).sort((a, b) => a - b);
  for (let i = 0; i < numbers.length; i++) {
    if (numbers[i] !== i + 1) fail(file, `round ${i + 1}`, 'rounds must be numbered 1..N with no gaps');
  }
  for (const round of rounds) {
    if (round.boss !== undefined && !byId.get(round.boss)?.boss) {
      fail(file, `round ${round.round}`, `${round.boss} is not a boss`);
    }
    if (round.boss !== undefined && round.bosses !== undefined) {
      fail(file, `round ${round.round}`, 'a round names boss or bosses, not both');
    }
    for (const entry of round.bosses ?? []) {
      if (!byId.get(entry.id)?.boss) fail(file, `round ${round.round}`, `${entry.id} is not a boss`);
    }
    for (const group of round.groups) {
      const enemy = byId.get(group.enemy);
      if (!enemy) fail(file, `round ${round.round}`, `unknown enemy ${group.enemy}`);
      if (group.count < 1) fail(file, `round ${round.round}`, `${group.enemy} count must be >= 1`);
      if (group.start > group.end) {
        fail(file, `round ${round.round}`, `${group.enemy} start is after end`);
      }
      if (!enemy) continue;
      for (const key of Object.keys(group.mods ?? {}) as EnemyMod[]) {
        if (!enemy.allowedMods.includes(key)) {
          fail(file, `round ${round.round}`, `enemy ${group.enemy} does not allow mod ${key}`);
        }
      }
    }
  }
}

function checkMaps(maps: MapDef[], roundCount: number): void {
  const orders = new Set<number>();
  const taken = new Set<number>();
  for (const map of maps) {
    const file = `data/maps/${map.id}.json`;
    const { order, firstRound, lastRound } = map.level;
    if (firstRound > lastRound) fail(file, map.id, `level firstRound ${firstRound} is after lastRound ${lastRound}`);
    if (lastRound > roundCount) fail(file, map.id, `level lastRound ${lastRound} is past ${roundCount} rounds`);
    if (orders.has(order)) fail(file, map.id, `level order ${order} is used by another map`);
    orders.add(order);
    for (let round = firstRound; round <= lastRound; round++) {
      if (taken.has(round)) fail(file, map.id, `round ${round} belongs to another map too`);
      taken.add(round);
    }
    for (const path of map.paths) {
      if (path.points.length < 2) fail(file, map.id, `path ${path.id} needs at least 2 points`);
      for (const [x, y] of path.points) {
        if (!Number.isFinite(x) || !Number.isFinite(y)) {
          fail(file, map.id, `path ${path.id} has a non-finite point`);
        }
      }
      // A road starts past an edge of the play area: left, top, right (under the shop strip) or bottom.
      const [x, y] = path.points[0] ?? [Number.NaN, Number.NaN];
      const area = map.playArea;
      const outsideOrEdge = x <= area.x || y <= area.y || x >= area.x + area.width || y >= area.y + area.height;
      if (!outsideOrEdge) {
        fail(file, map.id, `path ${path.id} must start outside or on the board edge`);
      }
    }
    // Roads that fork or come in by two entrances all end at the same treehouse.
    const ends = map.paths.map((path) => path.points[path.points.length - 1] ?? [Number.NaN, Number.NaN]);
    for (const end of ends) {
      if (Math.hypot(end[0] - ends[0]![0], end[1] - ends[0]![1]) > 1) {
        fail(file, map.id, 'every path of a map must end at the same point (the treehouse)');
      }
    }
  }
}

function checkDifficulties(difficulties: DifficultyDef[], roundCount: number): void {
  const file = 'data/difficulties.json';
  for (const difficulty of difficulties) {
    if (difficulty.lastRound > roundCount) {
      fail(file, difficulty.id, `lastRound ${difficulty.lastRound} is past ${roundCount} rounds`);
    }
  }
}
