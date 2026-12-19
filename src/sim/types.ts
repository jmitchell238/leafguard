import type { DamageType, TargetMode } from '../data/schema';

// Everything the player can do is a Command. The UI never edits world state directly.
export type Command =
  | { type: 'startRound' }
  | { type: 'placeTower'; towerId: string; x: number; y: number }
  | { type: 'upgradeTower'; towerUid: number; path: 0 | 1 | 2 }
  | { type: 'sellTower'; towerUid: number }
  | { type: 'moveFriend'; towerUid: number; x: number; y: number }
  | { type: 'setTargetMode'; towerUid: number; mode: TargetMode }
  | { type: 'setSpeed'; speed: 0 | 1 | 2 | 3 } // 0 = paused
  | { type: 'setAutoStart'; on: boolean }
  // Spend one power-up from the backpack. towerUid is needed only by the Golden Acorn.
  | { type: 'usePowerup'; powerupId: string; towerUid?: number };

export type FailReason =
  | 'not_enough_seeds'
  | 'bad_spot'
  | 'round_running'
  | 'locked_path'
  | 'path_maxed'
  | 'unknown_tower'
  | 'game_over'
  | 'unknown_powerup'
  | 'none_left'
  | 'not_running'
  | 'not_needed';
export type CommandResult = { ok: true; towerUid?: number } | { ok: false; reason: FailReason };

// The sim tells the outside world what happened by emitting events. The renderer and audio
// read them once per frame and the queue is then cleared. Events never change state.
export type SimEvent =
  | { type: 'roundStarted'; round: number }
  | { type: 'roundEnded'; round: number; bonus: number }
  | { type: 'enemySpawned'; uid: number; enemyId: string }
  | { type: 'enemyPopped'; uid: number; enemyId: string; x: number; y: number; seeds: number }
  | { type: 'enemyLeaked'; uid: number; enemyId: string; hearts: number }
  | { type: 'bossSpawned'; uid: number; enemyId: string }
  // A boss move. x,y is where it happened; toX,toY is where a hop landed (otherwise the same spot).
  | { type: 'bossMove'; uid: number; enemyId: string; move: 'shed' | 'hide' | 'reveal' | 'hop' | 'phase' | 'shell' | 'unshell' | 'heal' | 'dash' | 'dashEnd'; x: number; y: number; toX: number; toY: number }
  | { type: 'towerPlaced'; towerUid: number }
  | { type: 'towerUpgraded'; towerUid: number; path: 0 | 1 | 2; tier: number }
  | { type: 'towerMoved'; towerUid: number }
  | { type: 'towerSold'; towerUid: number; refund: number }
  | { type: 'powerupEarned'; powerupId: string; x: number; y: number }
  | { type: 'powerupUsed'; powerupId: string; towerUid?: number }
  | { type: 'towerFired'; towerUid: number; kind: string; targetX: number; targetY: number }
  | { type: 'projectileHit'; x: number; y: number; damageType: DamageType }
  | { type: 'victory' }
  | { type: 'defeat' };

export interface TowerState {
  uid: number;
  towerId: string;
  x: number;
  y: number;
  tiers: [number, number, number]; // tier owned on each path, 0..3
  targetMode: TargetMode;
  cooldown: number; // seconds until it can attack
  volley: number; // counts attacks; ring towers use its parity
  paid: number; // total seeds paid (price + upgrades) for sell value
  // derived, recomputed whenever tiers change:
  attack: import('../data/schema').AttackDef;
}

// Enemy and projectile data live in typed-array pools (see 5.1). A "view" object is handed
// to the renderer each frame instead of copying.
export interface EnemyView {
  count: number; // number of alive enemies
  index: Uint16Array; // indices of alive enemies
}

export interface WorldSnapshotForRender {
  time: number;
  round: number; // next round to play when idle, or the running round
  phase: 'idle' | 'running' | 'roundEnd' | 'victory' | 'defeat';
  seeds: number;
  hearts: number;
  speed: 0 | 1 | 2 | 3;
  autoStart: boolean;
  towers: readonly TowerState[];
  enemies: import('./pools').EnemyPool;
  projectiles: import('./pools').ProjectilePool;
  events: readonly SimEvent[]; // events since the last frame
}

export type Phase = WorldSnapshotForRender['phase'];

export interface Hit {
  damage: number;
  damageType: DamageType;
  slowFactor: number;
  slowDuration: number;
  slowsBlimps: boolean;
  blimpBonus: number;
  seesSneaky: boolean;
}
