# Architecture

Read docs/GAME_SPEC.md first. This file says how the code is organized. The key idea:

> **The game logic is pure TypeScript. It never imports Phaser, the DOM, or anything from the browser.** Phaser only draws what the logic says and sends the player's taps in as commands.

That makes the logic testable with Vitest in plain Node, and it makes the game deterministic.

## 1. Stack

| Thing | Choice |
|---|---|
| Language | TypeScript, `strict` mode on |
| Renderer / engine | Phaser 4 (the 4.x major version; check `npm view phaser version`) |
| Bundler / dev server | Vite |
| Tests | Vitest (Node environment for `src/sim`) |
| Data validation | zod |
| Save storage | idb-keyval (IndexedDB) with a localStorage fallback |
| PWA | vite-plugin-pwa (Workbox) |
| Node | an LTS version (check `node -v`; 20 or newer) |
| Shell | Windows PowerShell. Use `;` not `&&` between commands if it is Windows PowerShell 5.1 |

## 2. Folder structure

```text
leafguard/
  AGENTS.md  README.md  .gitignore
  index.html                    viewport-fit=cover, apple meta tags, touch-action: none
  package.json  tsconfig.json  vite.config.ts  vitest.config.ts
  public/
    manifest.webmanifest        base-aware (start_url and scope = /leafguard/)
    icons/                      icon-192.png icon-512.png maskable-512.png apple-touch-icon-180.png
    assets/                     shipped art, audio (see docs/ART_PIPELINE.md)
  data/                         GAME DATA, plain JSON, no code (already in the repo)
    towers.json  enemies.json  rounds.json  difficulties.json  maps/meadow.json
  docs/                         the specs (this folder)
  src/
    main.ts                     creates the Phaser game, registers the service worker
    data/
      schema.ts                 the TypeScript interfaces in section 3 (copy exactly)
      validators.ts             zod schemas + cross-checks (section 3.2)
      load.ts                   imports ../../data/*.json, validates, returns a GameData object
    sim/                        PURE LOGIC. No Phaser, no DOM, no Date.now, no Math.random
      types.ts                  Command, SimEvent, state types (section 4)
      world.ts                  World class: owns all state, tick(), dispatch()
      loop.ts                   FixedStepper: accumulator + speed (section 5)
      rng.ts                    seeded RNG (mulberry32)
      path.ts                   Catmull-Rom spline baked into a distance table
      geometry.ts               circle/polygon helpers, distance to path
      spatialHash.ts            uniform grid for fast range queries
      pools.ts                  EnemyPool and ProjectilePool (typed arrays)
      stats.ts                  applyUpgrades(base, effects), prices, sell value
      upgrades.ts               canBuyUpgrade (every path to tier 3)
      damage.ts                 applyHit(): layers, children, immunity, slow
      systems/
        commands.ts  spawn.ts  move.ts  regrow.ts  target.ts
        attack.ts  projectile.ts  economy.ts  round.ts
      snapshot.ts               toAutosave(world) / fromAutosave(data)
    render/                     Phaser. Reads world state, never changes it
      scenes/
        BootScene.ts  PreloadScene.ts  TitleScene.ts  MapSelectScene.ts
        DifficultyScene.ts  GameScene.ts  HudScene.ts  PauseScene.ts
        SettingsScene.ts  VictoryScene.ts  DefeatScene.ts  ParentScene.ts
      view/                     EnemyView, TowerView, ProjectileView, RangeCircle, PopEffects
      ui/                       Button, Panel, ShopCard, UpgradeButton, Slider (all >= 110 units)
      placeholders.ts           makes placeholder textures at runtime (docs/ART_PIPELINE.md)
      scale.ts                  Scale EXPAND setup (fills the screen around a 1600 x 1200 safe area)
      view/viewport.ts          Visible world rect, UI scale and portrait check (pure), camera centering
    audio/                      sound manager (Web Audio, unlock on first tap)
    save/
      saveStore.ts              load/save, migrations, fallback storage
      defaults.ts
    platform/
      hub.ts                    Home button URL, wake lock helper
  tests/
    sim/                        *.test.ts, one file per module
    data/                       data validation tests
  tools/                        small dev scripts (rounds report, atlas packing)
  art/                          NOT shipped: .blend files, render scripts, source images
  .github/workflows/deploy.yml  build + GitHub Pages deploy (added in step 0.3)
```

Rules:

- `src/sim` may import only from `src/data/schema.ts` and from itself. A test (`tests/sim/purity.test.ts`, step 1.3) scans `src/sim` and fails if any file imports `phaser` or uses `document`, `window`, `Date.now`, `performance.now`, or `Math.random`.
- `src/render` may import `src/sim` types and read state. It never writes to world state directly; it sends `Command` objects through `world.dispatch`.
- `src/data` is the only code that touches the JSON files.

## 3. Data interfaces

These interfaces describe the JSON in `data/` **exactly**. Create `src/data/schema.ts` by copying this block (build step 1.1).

```typescript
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
  projectile: string;        // visual id, e.g. 'acorn'
  damage: number;            // layers (or hit points) removed per hit; 0 is allowed (honey)
  pierce: number;            // how many different enemies one projectile or pulse can hit
  rate: number;              // seconds between attacks
  range: number;             // world units
  projectileSpeed: number;   // world units per second (0 for pulse)
  damageType: DamageType;
  count: number;             // projectiles per attack (straight, arc) or quills (ring)
  spreadDeg: number;         // angle between projectiles when count > 1 (straight)
  splashRadius: number;      // 0 = no splash
  slowFactor: number;        // 1 = no slow, 0.5 = half speed
  slowDuration: number;      // seconds
  blimpBonus: number;        // extra damage when the target is a blimp
  seesSneaky: boolean;       // can target and hit sneaky enemies
  slowsBlimps: boolean;      // slow effects work on blimps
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
  cost: number;              // Normal-difficulty price
  description: string;
  effects: Effect[];         // applied in order to a copy of baseAttack
}

export interface TowerDef {
  id: string;
  name: string;
  category: TowerCategory;
  description: string;
  cost: number;              // Normal-difficulty price
  footprint: number;         // placement radius in world units
  placement: 'land' | 'water' | 'both';
  color: string;             // placeholder art color, '#RRGGBB'
  baseAttack: AttackDef;
  pathNames: [string, string, string];
  upgrades: UpgradeDef[];    // exactly 9: 3 paths x 3 tiers
}

// ---------- enemies (data/enemies.json is EnemyDef[]) ----------
export interface EnemyDef {
  id: string;
  name: string;
  hp: number;                // hits needed to pop this layer (before helmet doubling)
  speed: number;             // world units per second on Easy (before difficulty speedMult)
  radius: number;            // hit radius in world units
  cash: number;              // seeds paid when this layer pops
  rbe: number;               // total hits to clear this enemy and everything inside it; also hearts lost if it leaks
  isBlimp: boolean;          // big: ignores slows unless the attack has slowsBlimps
  children: { id: string; count: number }[]; // spawned when this layer pops
  immune: DamageType[];
  allowedMods: EnemyMod[];
  regrowInto: string | null; // for bouncy: the type this becomes when it regrows one layer
  color: string;             // placeholder art color
}

// ---------- rounds (data/rounds.json is RoundDef[]) ----------
export interface SpawnGroup {
  enemy: string;             // EnemyDef id
  count: number;
  start: number;             // seconds after the round starts when the first enemy spawns
  end: number;               // seconds after the round starts when the last enemy spawns
  mods?: EnemyMods;
}
export interface RoundDef {
  round: number;             // 1-based
  groups: SpawnGroup[];
  hint?: string;             // short plain sentence shown (and later spoken) when this round begins
}

// ---------- difficulty (data/difficulties.json is DifficultyDef[]) ----------
export interface DifficultyDef {
  id: 'easy' | 'normal';
  name: string;
  lives: number;
  startSeeds: number;
  priceMult: number;         // multiplies friend prices, rounded to nearest 5
  upgradeMult: number;       // multiplies upgrade prices, rounded to nearest 5 (min 5)
  sellRate: number;          // share of seeds paid returned on sell, rounded down
  speedMult: number;         // multiplies enemy speed
  blimpHpMult: number;       // multiplies blimp hp, rounded to nearest whole number
  firstRound: number;
  lastRound: number;
}

// ---------- maps (data/maps/*.json is MapDef) ----------
export interface MapDef {
  id: string;
  name: string;
  difficulty: 'starter' | 'medium' | 'tricky' | 'expert';
  background: string;        // atlas frame key of the pre-rendered board
  overlay: string;           // atlas frame key drawn above enemies (tree tops, bridges)
  world: { width: number; height: number };
  playArea: { x: number; y: number; width: number; height: number }; // where towers may be placed
  trackWidth: number;        // towers cannot overlap the track: distance to centerline >= trackWidth/2 + footprint
  paths: { id: number; tension: number; points: Point[] }[]; // Catmull-Rom control points
  blockers: { id: string; kind: 'tree' | 'rock' | 'pond'; polygon: Polygon }[];
  water: Polygon[];
  treehouse: { x: number; y: number }; // where the exit is drawn
}
```

### 3.1 Which file holds what

| File | Type |
|---|---|
| `data/towers.json` | `TowerDef[]` |
| `data/enemies.json` | `EnemyDef[]` |
| `data/rounds.json` | `RoundDef[]` |
| `data/difficulties.json` | `DifficultyDef[]` |
| `data/maps/meadow.json` | `MapDef` |

### 3.2 Validation (done once at load)

zod schemas (in `validators.ts`) must check shape, and these cross-checks must also run. If anything fails, throw an error that says which file and which id:

1. Every tower has exactly 9 upgrades: for every path 0..2 and tier 1..3 exactly one.
2. Every `effects[].stat` is a numeric or boolean field of `AttackDef` (not `kind`, `projectile`, `damageType`).
3. Every enemy `children[].id` and `regrowInto` refers to an existing enemy; no cycles in `children`.
4. Every enemy's `rbe` equals `hp + sum(count * child.rbe)`.
5. Rounds are numbered 1..N with no gaps; every group's enemy exists, `start <= end`, `count >= 1`, and each key in `mods` is in that enemy's `allowedMods`.
6. Every path point is finite; the path has at least 2 points; the first point is outside or on the board edge.
7. Every difficulty's `lastRound` is no greater than the number of rounds.

## 4. Runtime types (in `src/sim/types.ts`)

```typescript
import type { TargetMode, EnemyMods, DamageType } from '../data/schema';

// Everything the player can do is a Command. The UI never edits world state directly.
export type Command =
  | { type: 'startRound' }
  | { type: 'placeTower'; towerId: string; x: number; y: number }
  | { type: 'upgradeTower'; towerUid: number; path: 0 | 1 | 2 }
  | { type: 'sellTower'; towerUid: number }
  | { type: 'setTargetMode'; towerUid: number; mode: TargetMode }
  | { type: 'setSpeed'; speed: 0 | 1 | 2 | 3 }     // 0 = paused
  | { type: 'setAutoStart'; on: boolean };

export type FailReason =
  | 'not_enough_seeds' | 'bad_spot' | 'round_running' | 'locked_path'
  | 'path_maxed' | 'unknown_tower' | 'game_over';
export type CommandResult = { ok: true; towerUid?: number } | { ok: false; reason: FailReason };

// The sim tells the outside world what happened by emitting events. The renderer and audio
// read them once per frame and the queue is then cleared. Events never change state.
export type SimEvent =
  | { type: 'roundStarted'; round: number }
  | { type: 'roundEnded'; round: number; bonus: number }
  | { type: 'enemySpawned'; uid: number; enemyId: string }
  | { type: 'enemyPopped'; uid: number; enemyId: string; x: number; y: number; seeds: number }
  | { type: 'enemyLeaked'; uid: number; enemyId: string; hearts: number }
  | { type: 'towerPlaced'; towerUid: number }
  | { type: 'towerUpgraded'; towerUid: number; path: 0 | 1 | 2; tier: number }
  | { type: 'towerSold'; towerUid: number; refund: number }
  | { type: 'towerFired'; towerUid: number; kind: string; targetX: number; targetY: number }
  | { type: 'projectileHit'; x: number; y: number; damageType: DamageType }
  | { type: 'victory' }
  | { type: 'defeat' };

export interface TowerState {
  uid: number;
  towerId: string;
  x: number;
  y: number;
  tiers: [number, number, number];   // tier owned on each path, 0..3
  targetMode: TargetMode;
  cooldown: number;                  // seconds until it can attack
  volley: number;                    // counts attacks; ring towers use its parity
  paid: number;                      // total seeds paid (price + upgrades) for sell value
  // derived, recomputed whenever tiers change:
  attack: import('../data/schema').AttackDef;
}

// Enemy and projectile data live in typed-array pools (see 5.1). A "view" object is handed
// to the renderer each frame instead of copying.
export interface EnemyView {
  count: number;                     // number of alive enemies
  index: Uint16Array;                // indices of alive enemies
}

export interface WorldSnapshotForRender {
  time: number;
  round: number;                     // next round to play when idle, or the running round
  phase: 'idle' | 'running' | 'roundEnd' | 'victory' | 'defeat';
  seeds: number;
  hearts: number;
  speed: 0 | 1 | 2 | 3;
  autoStart: boolean;
  towers: readonly TowerState[];
  enemies: import('./pools').EnemyPool;
  projectiles: import('./pools').ProjectilePool;
  events: readonly SimEvent[];       // events since the last frame
}
```

## 5. The game loop and speed

The simulation advances in **fixed steps of 1/60 second**. Rendering runs at whatever the screen does (60 or 120 Hz).

```typescript
// src/sim/loop.ts
export const STEP = 1 / 60;
export const MAX_STEPS_PER_FRAME = 12;       // protects against a long pause (tab hidden)

export class FixedStepper {
  private acc = 0;
  speed: 0 | 1 | 2 | 3 = 1;                  // 0 = paused, 1 = normal, 3 = fast
  /** Call once per rendered frame with the real elapsed seconds. Returns steps to run. */
  advance(realDt: number): number {
    if (this.speed === 0) return 0;
    this.acc += Math.min(realDt, 0.25) * this.speed;
    let steps = 0;
    while (this.acc >= STEP && steps < MAX_STEPS_PER_FRAME) { this.acc -= STEP; steps++; }
    if (steps === MAX_STEPS_PER_FRAME) this.acc = 0;   // drop the backlog instead of spiraling
    return steps;
  }
}
// In GameScene.update(timeMs, deltaMs): for (n = stepper.advance(deltaMs / 1000)) world.tick(STEP)
```

Rules:
- `world.tick(dt)` always receives exactly `STEP`. Nothing in the sim reads a clock.
- Fast-forward changes how many steps run per frame. It never changes dt. This keeps results identical at every speed.
- Pausing sets speed 0. The pause overlay and the settings screen both pause.
- The simulation clock is `world.time` (seconds), increased by `STEP` on each tick.
- Random numbers come only from `world.rng` (seeded). The MVP uses almost none; the rule keeps it deterministic.
- Determinism test: running the same data and the same list of commands twice gives byte-identical end state.

### 5.1 Pools (no per-frame allocation)

`EnemyPool` and `ProjectilePool` hold their fields in typed arrays with a fixed capacity (enemies 4096, projectiles 2048) and a free list. Per-enemy fields:

| Field | Array | Meaning |
|---|---|---|
| alive | Uint8Array | 1 if the slot is used |
| uid | Uint32Array | unique id, never reused (a counter); projectile hit lists store uids |
| type | Uint16Array | index into the enemies list |
| hp | Float32Array | hit points left on the current layer |
| mods | Uint8Array | bit 1 sneaky, bit 2 bouncy, bit 4 helmet |
| distance | Float32Array | distance along the path |
| x, y | Float32Array | cached position (from the path table) |
| slowFactor, slowUntil | Float32Array | current slow (1 = none) and the sim time it ends |
| regrowTimer | Float32Array | seconds until next regrow, or -1 |
| regrowCap | Uint16Array | type index to regrow back up to |

If a pool is full, drop the spawn and in development log a warning. A test must show the worst round (round 39) never fills the pool.

### 5.2 Path

`path.ts` bakes the Catmull-Rom curve into a table with one entry per world unit of length: `bake(points, tension) -> { length, pointAt(d) -> [x, y] }`. Clamp `d` to [0, length]. Duplicate the first and last control points when computing end segments. Unit tests: length of a straight line, position at 0 and at length, and monotonic distance.

### 5.3 Spatial hash

Uniform grid, cell size 64, rebuilt from the enemy pool at the start of each tick after movement. `queryCircle(x, y, r, out: number[])` writes the indices of enemies whose cell overlaps the circle. Callers still do the exact distance check.

## 6. Systems and tick order

`world.tick(STEP)` runs these in this order. Each is a small function in `systems/`:

1. **commands**: apply queued commands from `dispatch`.
2. **round** (start): if a round was started, load its groups and reset the spawn clock.
3. **spawn**: spawn enemies whose scheduled time has arrived.
4. **move**: advance each enemy by its speed (def speed x difficulty speedMult x slowFactor) x STEP. Update x, y. Enemies past the end leak: hearts -= current RBE, remove, emit `enemyLeaked`. If hearts <= 0, set phase to defeat and emit `defeat`.
5. **regrow**: tick regrow timers of bouncy enemies; change type when due.
6. **hash**: rebuild the spatial hash.
7. **target + attack**: for each friend with cooldown <= 0, pick a target by its mode and fire; set cooldown.
8. **projectile**: move projectiles, find hits through the hash, call `damage.applyHit`, handle splash and pierce, remove spent projectiles.
9. **economy**: nothing per tick except what `damage` paid out. (Round bonus is paid in step 10.)
10. **round** (end): if all groups have spawned and no enemies are alive: pay bonus, emit `roundEnded`, then move to victory or idle (or roundEnd then idle).

All state changes happen inside the sim. The renderer only reads.

## 7. Separation of logic and rendering

| Logic (`src/sim`) | Rendering (`src/render`) |
|---|---|
| Positions in world units | Converts world units to screen with one scale factor |
| Sim world is always 1600 x 1200 | Screen shows more of the world past that on wide or tall windows (below) |
| Knows "an enemy of type clay at distance 812" | Draws a sprite for it at the cached x, y |
| Emits `enemyPopped` | Plays confetti and a pop sound |
| Has no idea what a texture is | Has no idea what damage is |

Screen fitting (ADR 0019): the canvas uses Scale EXPAND with a 1600 x 1200 base, so it fills the window and the visible world grows past the 1600 x 1200 safe area in one direction. Every scene centers its main camera on (800, 600) with `bindView` and redraws on the scale manager's `resize` event; `viewport.ts` gives the visible rect. The board is baked once at the largest view (2800 x 1600 units) so resizing never re-bakes. Backgrounds and dims cover the visible rect; the shop strip hugs its right edge and the counters its left. On small screens a UI scale (at least 44 CSS px per 110 units, up to 1.8) makes the HUD bigger, and a held-upright screen shows a "turn me sideways" card and pauses the scenes underneath.

Rendering rules:
- Each Phaser scene's `update()` calls the stepper, then draws. Sprite objects are pooled and matched to enemies by `uid`.
- Placeholder art and real art use the same keys (docs/ART_PIPELINE.md), so swapping art never touches logic.
- HUD scene runs alongside the game scene and sends commands.
- The renderer uses the latest state without interpolation in the MVP. (Interpolating for 120 Hz screens is a later polish step.)

## 8. Save format

Storage: IndexedDB via idb-keyval, database `leafguard`, key `save`. If IndexedDB is not available, fall back to `localStorage` key `leafguard.save`. After the first save, call `navigator.storage.persist()` if available.

```typescript
// src/save/schema (in src/data/schema.ts or src/save/types.ts)
export interface Settings {
  musicVolume: number;        // 0..100, default 70
  effectsVolume: number;      // 0..100, default 80
  effectsScale: number;       // 0..100, default 100
  placement: 'confirm' | 'drag';   // default 'confirm'
  autoStart: boolean;         // default false
  gameHints: boolean;         // default true
  colorBlindRange: boolean;   // default false
  bigButtons: boolean;        // default true
}
export interface SavedTower {
  towerId: string;
  x: number;
  y: number;
  tiers: [number, number, number];
  targetMode: 'first' | 'last' | 'close' | 'strong';
  paid: number;
}
export interface Autosave {
  mapId: string;
  difficultyId: 'easy' | 'normal';
  round: number;              // the next round to play
  seeds: number;
  hearts: number;
  towers: SavedTower[];
}
export interface SaveData {
  version: 1;
  settings: Settings;
  stars: Record<string, { easy: boolean; normal: boolean }>;   // by mapId
  tutorialDone: boolean;
  autosave: Autosave | null;
}
```

- `saveStore.load()` returns a valid `SaveData` always: if nothing is stored, return defaults. If the stored version is older, run `migrate`. If the data is corrupt, return defaults and keep the corrupt blob under key `save.corrupt`.
- `saveStore.save(data)` is called when: a round ends (autosave), a win happens (stars), settings change, and the tutorial finishes. Debounce writes to at most one per second.
- `snapshot.ts`: `toAutosave(world)` and `fromAutosave(data, gameData)` build and restore a world. Restoring rebuilds each friend's `attack` from its tiers; it does not trust stored stats.

## 9. Testing rules (Vitest)

- Every file in `src/sim` has a test file in `tests/sim`.
- Tests use the real JSON in `data/` wherever possible, so data bugs fail tests.
- Headless "bot" tests run the whole world: place friends with `dispatch`, press `startRound`, call `tick(STEP)` in a loop until the round ends.
- Never use real time or real randomness in tests.
- `npm test` must pass before every commit.
