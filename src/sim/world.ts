import type { DifficultyDef, EnemyDef, MapDef, RoundDef, TowerDef } from '../data/schema';
import { bake, type BakedPath } from './path';
import { EnemyPool, ProjectilePool } from './pools';
import { mulberry32 } from './rng';
import type { Command, CommandResult, Phase, SimEvent, TowerState } from './types';

export interface WorldData {
  towers: TowerDef[];
  enemies: EnemyDef[];
  rounds: RoundDef[];
  difficulties: DifficultyDef[];
  maps: MapDef[];
}

export interface WorldOptions {
  seed?: number;
  hearts?: number;
  seeds?: number;
}

/** Empty world: time, commands, and pools. Rounds arrive in the next step. */
export class World {
  time = 0;
  seeds: number;
  hearts: number;
  round = 1;
  phase: Phase = 'idle';
  speed: 0 | 1 | 2 | 3 = 1;
  autoStart = false;
  towers: TowerState[] = [];
  events: SimEvent[] = [];
  readonly enemies = new EnemyPool();
  readonly projectiles = new ProjectilePool();
  readonly rng: () => number;
  readonly path: BakedPath;

  constructor(data: WorldData, mapId: string, difficultyId: string, options: WorldOptions = {}) {
    const map = data.maps.find((entry) => entry.id === mapId);
    const difficulty = data.difficulties.find((entry) => entry.id === difficultyId);
    if (!map) throw new Error(`data/maps: unknown map ${mapId}`);
    if (!difficulty) throw new Error(`data/difficulties.json: ${difficultyId}: unknown difficulty`);
    const track = map.paths[0];
    if (!track) throw new Error(`data/maps/${map.id}.json: ${map.id}: map has no path`);
    this.path = bake(track.points, track.tension);
    this.round = difficulty.firstRound;
    this.hearts = options.hearts ?? difficulty.lives;
    this.seeds = options.seeds ?? difficulty.startSeeds;
    this.rng = mulberry32(options.seed ?? 1);
  }

  dispatch(cmd: Command): CommandResult {
    if (cmd.type === 'setSpeed') {
      this.speed = cmd.speed;
      return { ok: true };
    }
    if (cmd.type === 'setAutoStart') {
      this.autoStart = cmd.on;
      return { ok: true };
    }
    return { ok: false, reason: 'unknown_tower' };
  }

  tick(dt: number): void {
    this.time += dt;
  }
}
