import type { PowerupsData } from '../data/powerups';
import type { DifficultyDef, EnemyDef, MapDef, RoundDef, TowerDef } from '../data/schema';
import { fromAutosave, toAutosave, type Autosave } from './snapshot';
import { bake, type BakedPath } from './path';
import { EnemyPool, ProjectilePool } from './pools';
import { SpatialHash } from './spatialHash';
import { mulberry32 } from './rng';
import { finishRound } from './systems/round';
import { moveEnemies } from './systems/move';
import { stepBosses } from './systems/boss';
import { regrowEnemies } from './systems/regrow';
import { bossSchedule, liveGroups, spawnDue, type LiveGroup } from './systems/spawn';
import { fireArc, firePulse, fireRing, fireStraight } from './systems/attack';
import { moveFriend, placeTower, sellTower, upgradeTower } from './systems/commands';
import { stepProjectiles } from './systems/projectile';
import { usePowerup } from './systems/powerups';
import { pickTarget } from './systems/target';
import type { Command, CommandResult, Phase, SimEvent, TowerState } from './types';

const targetScratch: number[] = [];

export interface WorldData {
  towers: TowerDef[];
  enemies: EnemyDef[];
  rounds: RoundDef[];
  difficulties: DifficultyDef[];
  maps: MapDef[];
  powerups: PowerupsData;
}

/** Test switches handed in as plain data by the parent's debug menu. All off in normal play. */
export interface SimDebug {
  /** Seeds are held at DEBUG_SEEDS, so they never run out. */
  infiniteSeeds: boolean;
  /** Every friend is placed at its highest upgrade tiers. */
  friendsMaxed: boolean;
  /** Leaks cost no hearts. */
  cantLose: boolean;
  /** A new run starts on the map's last round, where the boss is. */
  bossesOnly: boolean;
}

export const DEBUG_SEEDS = 99999;

export function noDebug(): SimDebug {
  return { infiniteSeeds: false, friendsMaxed: false, cantLose: false, bossesOnly: false };
}

export interface WorldOptions {
  seed?: number;
  hearts?: number;
  seeds?: number;
  debug?: Partial<SimDebug>;
  /** How many of each power-up the backpack holds. Defaults to the data's startCount of each. */
  backpack?: Record<string, number>;
}

export class World {
  time = 0;
  seeds: number;
  hearts: number;
  round = 1;
  phase: Phase = 'idle';
  speed: 0 | 1 | 2 | 3 = 1;
  autoStart = false;
  /** True from the end of a round until the next starts. A new or resumed map stays false, so it waits for Play. */
  roundJustEnded = false;
  towers: TowerState[] = [];
  events: SimEvent[] = [];
  readonly enemies = new EnemyPool();
  readonly projectiles = new ProjectilePool();
  readonly hash = new SpatialHash();
  readonly rng: () => number;
  /** Its own stream for earned power-ups, so a drop never changes how the round plays. */
  readonly earnRng: () => number;
  /** The first road. Maps with a fork or two entrances list more in paths; gloops take them in turn. */
  readonly path: BakedPath;
  readonly paths: BakedPath[];
  readonly map: MapDef;
  readonly towersById: ReadonlyMap<string, TowerDef>;
  nextTowerUid = 1;
  readonly enemyList: EnemyDef[];
  readonly enemiesById: ReadonlyMap<string, EnemyDef>;
  readonly enemyIndexById = new Map<string, number>();
  readonly blimpHpMult: number;
  readonly speedMult: number;
  readonly priceMult: number;
  readonly upgradeMult: number;
  readonly sellRate: number;
  readonly difficultyId: DifficultyDef['id'];
  /** The difficulty's full hearts. Stays the same when a run is resumed from an autosave. */
  readonly startHearts: number;
  readonly source: WorldData;
  /** First and last real round numbers of this map's level. */
  readonly firstRound: number;
  readonly lastRound: number;
  autosave!: Autosave;
  groups: LiveGroup[] = [];
  /** This round's bosses that have not walked in yet, soonest first, each with the second it arrives. */
  bossQueue: { id: string; at: number }[] = [];
  roundStartedAt = 0;
  /** Power-ups in the backpack, by id. The outside world saves this after a power-up is used. */
  backpack: Record<string, number> = {};
  /** Snail Shell: until this sim time every gloop walks at snailFactor of its speed. */
  snailUntil = -1;
  snailFactor = 1;
  debug: SimDebug = noDebug();

  private readonly rounds: RoundDef[];

  constructor(data: WorldData, mapId: string, difficultyId: string, options: WorldOptions = {}) {
    const map = data.maps.find((entry) => entry.id === mapId);
    const difficulty = data.difficulties.find((entry) => entry.id === difficultyId);
    if (!map) throw new Error(`data/maps: unknown map ${mapId}`);
    if (!difficulty) throw new Error(`data/difficulties.json: ${difficultyId}: unknown difficulty`);
    const track = map.paths[0];
    if (!track) throw new Error(`data/maps/${map.id}.json: ${map.id}: map has no path`);
    this.paths = map.paths.map((entry) => bake(entry.points, entry.tension));
    this.path = this.paths[0] ?? bake(track.points, track.tension);
    this.map = map;
    this.towersById = new Map(data.towers.map((tower) => [tower.id, tower]));
    this.rounds = data.rounds;
    this.enemyList = data.enemies;
    this.enemiesById = new Map(data.enemies.map((enemy) => [enemy.id, enemy]));
    data.enemies.forEach((enemy, index) => this.enemyIndexById.set(enemy.id, index));
    this.blimpHpMult = difficulty.blimpHpMult;
    this.speedMult = difficulty.speedMult;
    this.priceMult = difficulty.priceMult;
    this.upgradeMult = difficulty.upgradeMult;
    this.sellRate = difficulty.sellRate;
    this.difficultyId = difficulty.id;
    this.source = data;
    // A map is a level: it plays its own range of rounds and starts with its own seeds.
    this.firstRound = map.level.firstRound;
    this.lastRound = map.level.lastRound;
    this.round = map.level.firstRound;
    this.hearts = options.hearts ?? difficulty.lives;
    this.startHearts = difficulty.lives;
    const start = map.level.startSeeds;
    this.seeds = options.seeds ?? (typeof start === 'number' ? start : start[difficulty.id]);
    this.rng = mulberry32(options.seed ?? 1);
    this.earnRng = mulberry32((options.seed ?? 1) ^ 0x5bd1e995);
    this.debug = { ...noDebug(), ...options.debug };
    this.setBackpack(options.backpack);
    if (this.debug.bossesOnly) this.round = this.lastRound;
    this.holdSeeds();
    this.autosave = toAutosave(this);
  }

  /** Auto Start may start the next round: only after a round has ended on this board. */
  get autoStartDue(): boolean {
    return this.autoStart && this.phase === 'idle' && this.roundJustEnded;
  }

  /** Fill the backpack from counts: unknown ids dropped, each a whole number, 0 or more. Missing ids get startCount. */
  setBackpack(counts?: Record<string, number>): void {
    const { items, startCount } = this.source.powerups;
    const next: Record<string, number> = {};
    for (const item of items) {
      const have = counts?.[item.id];
      next[item.id] = typeof have === 'number' && Number.isFinite(have) ? Math.max(0, Math.floor(have)) : startCount;
    }
    this.backpack = next;
  }

  /** With infinite seeds on, top the purse back up. */
  holdSeeds(): void {
    if (this.debug.infiniteSeeds) this.seeds = DEBUG_SEEDS;
  }

  dispatch(cmd: Command): CommandResult {
    const result = this.run(cmd);
    this.holdSeeds();
    return result;
  }

  private run(cmd: Command): CommandResult {
    if (cmd.type === 'setSpeed') {
      this.speed = cmd.speed;
      return { ok: true };
    }
    if (cmd.type === 'setAutoStart') {
      this.autoStart = cmd.on;
      return { ok: true };
    }
    if (cmd.type === 'usePowerup') return usePowerup(this, cmd.powerupId, cmd.towerUid);
    if (cmd.type === 'startRound') return this.startRound();
    if (cmd.type === 'placeTower') return placeTower(this, cmd.towerId, cmd.x, cmd.y);
    if (cmd.type === 'upgradeTower') return upgradeTower(this, cmd.towerUid, cmd.path);
    if (cmd.type === 'sellTower') return sellTower(this, cmd.towerUid);
    if (cmd.type === 'moveFriend') return moveFriend(this, cmd.towerUid, cmd.x, cmd.y);
    if (cmd.type === 'setTargetMode') {
      const tower = this.towers.find((entry) => entry.uid === cmd.towerUid);
      if (!tower) return { ok: false, reason: 'unknown_tower' };
      tower.targetMode = cmd.mode;
      return { ok: true };
    }
    return { ok: false, reason: 'unknown_tower' };
  }

  tick(dt: number): void {
    this.holdSeeds();
    spawnDue(this);
    stepBosses(this, dt);
    moveEnemies(this, dt);
    regrowEnemies(this, dt);
    this.hash.rebuild(this.enemies);
    stepTowers(this, dt);
    stepProjectiles(this, dt);
    const phase = this.phase;
    finishRound(this);
    if (phase === 'running' && this.phase === 'idle') {
      this.roundJustEnded = true;
      this.autosave = toAutosave(this);
    }
    this.holdSeeds();
    this.time += dt;
  }

  private startRound(): CommandResult {
    if (this.phase === 'victory' || this.phase === 'defeat') return { ok: false, reason: 'game_over' };
    if (this.phase !== 'idle') return { ok: false, reason: 'round_running' };
    const round = this.rounds.find((entry) => entry.round === this.round);
    if (!round) return { ok: false, reason: 'game_over' };
    this.phase = 'running';
    this.roundJustEnded = false;
    this.roundStartedAt = this.time;
    this.groups = liveGroups(round.groups);
    this.bossQueue = bossSchedule(round, this);
    this.autosave = toAutosave(this);
    this.events.push({ type: 'roundStarted', round: this.round });
    return { ok: true };
  }

  /** Put the board back to the start of the round that was just lost. */
  tryRoundAgain(): void {
    const save = this.autosave;
    const restored = fromAutosave(save, this.source);
    this.seeds = restored.seeds;
    this.hearts = restored.hearts;
    this.round = restored.round;
    this.phase = 'idle';
    this.roundJustEnded = false;
    this.towers = restored.towers;
    this.nextTowerUid = restored.nextTowerUid;
    this.groups = [];
    this.bossQueue = [];
    this.time = 0;
    this.roundStartedAt = 0;
    this.snailUntil = -1;
    this.snailFactor = 1;
    this.autosave = restored.autosave;
    for (const index of [...this.enemies.aliveIndices]) this.enemies.free(index);
    for (const index of [...this.projectiles.aliveIndices]) this.projectiles.free(index);
    this.hash.rebuild(this.enemies);
  }
}

/** Friends attack only while a round is running, and only when a target is in range. */
function stepTowers(world: World, dt: number): void {
  if (world.phase !== 'running') return;
  for (const tower of world.towers) {
    if (tower.cooldown > 0) tower.cooldown -= dt;
    if (tower.cooldown > 0) continue;
    const attack = tower.attack;
    let fired = false;
    if (attack.kind === 'ring') {
      fired = fireRing(world, attack, tower.x, tower.y, tower.uid, tower.volley);
      if (fired) tower.volley += 1;
    } else if (attack.kind === 'pulse') {
      fired = firePulse(world, attack, tower.x, tower.y, tower.uid);
    } else {
      const target = pickTarget(
        world,
        tower.x,
        tower.y,
        attack.range,
        tower.targetMode,
        attack.damageType,
        attack.seesSneaky,
        world.hash,
        targetScratch,
      );
      if (target < 0) continue;
      if (attack.kind === 'arc') fireArc(world, attack, tower.x, tower.y, tower.uid, target);
      else fireStraight(world, attack, tower.x, tower.y, tower.uid, target);
      fired = true;
    }
    if (fired) tower.cooldown += attack.rate;
  }
}
