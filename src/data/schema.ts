// src/data/schema.ts  (created in build step 1.1; copy exactly from here)

// ---------- shared ----------
export type Point = [number, number];
export type Polygon = Point[];
export type DamageType = 'poke' | 'boom' | 'chill' | 'zap' | 'sticky'; // 'zap' is reserved for later phases
export type TargetMode = 'first' | 'last' | 'close' | 'strong';
export type TowerCategory = 'quick' | 'heavy' | 'wonder' | 'helper';
export type EnemyMod = 'sneaky' | 'bouncy' | 'helmet';
export type EnemyMods = Partial<Record<EnemyMod, true>>;

// ---------- towers (data/towers.json is TowerDef[]) ----------
export type AttackKind = 'straight' | 'arc' | 'ring' | 'pulse';

export interface AttackDef {
  kind: AttackKind;
  projectile: string; // visual id, e.g. 'acorn'
  damage: number; // layers (or hit points) removed per hit; 0 is allowed (honey)
  pierce: number; // how many different enemies one projectile or pulse can hit
  rate: number; // seconds between attacks
  range: number; // world units
  projectileSpeed: number; // world units per second (0 for pulse)
  damageType: DamageType;
  count: number; // projectiles per attack (straight, arc) or quills (ring)
  spreadDeg: number; // angle between projectiles when count > 1 (straight)
  splashRadius: number; // 0 = no splash
  slowFactor: number; // 1 = no slow, 0.5 = half speed
  slowDuration: number; // seconds
  blimpBonus: number; // extra damage when the target is a blimp
  seesSneaky: boolean; // can target and hit sneaky enemies
  slowsBlimps: boolean; // slow effects work on blimps
}
export type AttackStat = keyof Omit<AttackDef, 'kind' | 'projectile' | 'damageType'>;

export interface Effect {
  op: 'add' | 'mul' | 'set';
  stat: AttackStat;
  value: number | boolean;
}

export interface UpgradeDef {
  id: string;
  name: string;
  path: 0 | 1 | 2;
  tier: 1 | 2 | 3;
  cost: number; // Normal-difficulty price
  description: string;
  effects: Effect[]; // applied in order to a copy of baseAttack
}

export interface TowerDef {
  id: string;
  name: string;
  category: TowerCategory;
  description: string;
  cost: number; // Normal-difficulty price
  footprint: number; // placement radius in world units
  placement: 'land' | 'water' | 'both';
  color: string; // placeholder art color, '#RRGGBB'
  baseAttack: AttackDef;
  pathNames: [string, string, string];
  upgrades: UpgradeDef[]; // exactly 9: 3 paths x 3 tiers
}

// ---------- enemies (data/enemies.json is EnemyDef[]) ----------
export interface EnemyDef {
  id: string;
  name: string;
  hp: number; // hits needed to pop this layer (before helmet doubling)
  speed: number; // world units per second on Easy (before difficulty speedMult)
  radius: number; // hit radius in world units
  cash: number; // seeds paid when this layer pops
  rbe: number; // total hits to clear this enemy and everything inside it; also hearts lost if it leaks
  isBlimp: boolean; // big: ignores slows unless the attack has slowsBlimps
  children: { id: string; count: number }[]; // spawned when this layer pops
  immune: DamageType[];
  allowedMods: EnemyMod[];
  regrowInto: string | null; // for bouncy: the type this becomes when it regrows one layer
  color: string; // placeholder art color
}

// ---------- rounds (data/rounds.json is RoundDef[]) ----------
export interface SpawnGroup {
  enemy: string; // EnemyDef id
  count: number;
  start: number; // seconds after the round starts when the first enemy spawns
  end: number; // seconds after the round starts when the last enemy spawns
  mods?: EnemyMods;
}
export interface RoundDef {
  round: number; // 1-based
  groups: SpawnGroup[];
  hint?: string; // short plain sentence shown (and later spoken) when this round begins
}

// ---------- difficulty (data/difficulties.json is DifficultyDef[]) ----------
export interface DifficultyDef {
  id: 'easy' | 'normal';
  name: string;
  lives: number;
  startSeeds: number;
  priceMult: number; // multiplies tower and upgrade prices, rounded to nearest 5
  speedMult: number; // multiplies enemy speed
  blimpHpMult: number; // multiplies blimp hp, rounded to nearest whole number
  firstRound: number;
  lastRound: number;
}

// ---------- maps (data/maps/*.json is MapDef) ----------
export interface MapDef {
  id: string;
  name: string;
  difficulty: 'starter' | 'medium' | 'tricky' | 'expert';
  background: string; // atlas frame key of the pre-rendered board
  overlay: string; // atlas frame key drawn above enemies (tree tops, bridges)
  world: { width: number; height: number };
  playArea: { x: number; y: number; width: number; height: number }; // where towers may be placed
  trackWidth: number; // towers cannot overlap the track: distance to centerline >= trackWidth/2 + footprint
  paths: { id: number; tension: number; points: Point[] }[]; // Catmull-Rom control points
  blockers: { id: string; kind: 'tree' | 'rock' | 'pond'; polygon: Polygon }[];
  water: Polygon[];
  treehouse: { x: number; y: number }; // where the exit is drawn
}
