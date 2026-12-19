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
  /** What a voice says for a child who cannot read. */
  say: string;
  path: 0 | 1 | 2;
  tier: 1 | 2 | 3;
  cost: number; // Normal-difficulty price
  description: string;
  effects: Effect[]; // applied in order to a copy of baseAttack
}

export interface TowerDef {
  id: string;
  name: string;
  say: string;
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
/** A map's boss. Every boss has a fixed leak cost and arrives after its round's normal wave has finished spawning. */
interface BossBase {
  leakHearts: number; // hearts lost if this boss reaches the treehouse (fixed, whatever is left of it)
  arrivalDelay: number; // seconds after the boss's anchor moment (see joinsLastGroupAt)
  joinsLastGroupAt: number; // 0..1: how far through the round's last-starting group's spawn window the boss's anchor moment falls (0 = its start, 0.5 = halfway), so the path is never empty before the boss
}
export type BossDef =
  | (BossBase & { move: 'shed'; interval: number; gloop: string; minCount: number; maxCount: number })
  | (BossBase & { move: 'hide'; interval: number; hideSeconds: number; hiddenSpeedMult: number })
  | (BossBase & { move: 'hop'; interval: number; hopDistance: number })
  | (BossBase & { move: 'phases'; summon: string; summonCount?: number }) // phase one wears a helmet (double hp); when it breaks, summon this many gloops (default 1)
  | (BossBase & { move: 'shell'; interval: number; shellSeconds: number }) // every interval it pulls into its shell for a few seconds: visible, but takes no damage
  | (BossBase & { move: 'heal'; interval: number; healFraction: number }) // every interval it regains this share of its full health
  | (BossBase & { move: 'dash'; interval: number; dashSeconds: number; dashSpeedMult: number }); // every interval it rolls at a multiplied speed for a short time
export type BossMove = BossDef['move'];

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
  boss?: BossDef; // present only on the four map bosses
}

// ---------- rounds (data/rounds.json is RoundDef[]) ----------
export interface SpawnGroup {
  enemy: string; // EnemyDef id
  count: number;
  start: number; // seconds after the round starts when the first enemy spawns
  end: number; // seconds after the round starts when the last enemy spawns
  mods?: EnemyMods;
}
/** One boss of a round that brings back several (the boss rush). */
export interface BossEntry {
  id: string; // EnemyDef id of a boss
  delay: number; // seconds after the boss anchor moment (replaces that boss's own arrivalDelay)
}
export interface RoundDef {
  round: number; // 1-based
  groups: SpawnGroup[];
  boss?: string; // EnemyDef id of this round's boss; it arrives after the groups above finish spawning
  bosses?: BossEntry[]; // several bosses, each with its own arrival delay (use this or boss, not both)
  hint?: string; // short plain sentence shown (and later spoken) when this round begins
}

// ---------- difficulty (data/difficulties.json is DifficultyDef[]) ----------
export interface DifficultyDef {
  id: 'easy' | 'normal';
  name: string;
  lives: number;
  startSeeds: number;
  priceMult: number; // multiplies friend (animal) buy prices, rounded to nearest 5
  upgradeMult: number; // multiplies upgrade prices, rounded to nearest 5 (at least 5)
  sellRate: number; // share of everything paid (friend + upgrades) given back on sell, rounded down
  speedMult: number; // multiplies enemy speed
  blimpHpMult: number; // multiplies blimp hp, rounded to nearest whole number
  firstRound: number;
  lastRound: number;
}

// ---------- maps (data/maps/*.json is MapDef) ----------
export type MapTheme = 'meadow' | 'autumn' | 'pond' | 'snow' | 'twilight' | 'beach' | 'mushroom' | 'orchard' | 'canyon' | 'cloud';

/** A map is a level: ten rounds taken from data/rounds.json, played in order. */
export interface LevelDef {
  order: number; // 1-based position in the unlock order
  firstRound: number; // real round number in rounds.json
  lastRound: number;
  startSeeds: number | { easy: number; normal: number }; // one number for both difficulties, or one per difficulty
}

export interface MapDef {
  id: string;
  name: string;
  difficulty: 'starter' | 'medium' | 'tricky' | 'expert';
  theme: MapTheme;
  level: LevelDef;
  background: string; // atlas frame key of the pre-rendered board
  overlay: string; // atlas frame key drawn above enemies (tree tops, bridges)
  world: { width: number; height: number };
  playArea: { x: number; y: number; width: number; height: number }; // where towers may be placed
  trackWidth: number; // towers cannot overlap the track: distance to centerline >= trackWidth/2 + footprint
  paths: { id: number; tension: number; points: Point[] }[]; // Catmull-Rom control points
  blockers: { id: string; kind: 'tree' | 'rock' | 'pond'; polygon: Polygon }[];
  water: Polygon[]; // open water: no friend stands in it, and the board paints it as sea
  treehouse: { x: number; y: number }; // where the exit is drawn
}
