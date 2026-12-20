import Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { dataForMap } from '../../data/daily';
import { loadGameData } from '../../data/load';
import { devHeartOverride } from '../../platform/dev';
import { changesRun, debugNow, EXTRA_SPEED, simDebugOf } from '../../save/debug';
import { askToPersist, gameSave } from '../../save/device';
import type { SaveData, Settings } from '../../save/types';
import { awardWin } from '../../save/earn';
import { winStickerDefs } from '../../save/dailySticker';
import { earnStickers, winFacts } from '../../save/stickers';
import { dateOfDailyId } from '../../sim/dailyMap';
import { log } from '../../platform/log';
import { today } from '../../platform/today';
import { currentPlayer, defaultProfiles, type Profiles } from '../../save/profiles';
import { FixedStepper, STEP } from '../../sim/loop';
import { mulberry32 } from '../../sim/rng';
import { fromAutosave, liveAutosave, playSignature } from '../../sim/snapshot';
import { starsForWin } from '../../sim/stars';
import { World } from '../../sim/world';
import type { RunRequest } from '../flow';
import { ensureKit } from '../kitLoad';
import { ActorView } from '../view/actors';
import { drawBoard } from '../view/board';
import { bindView } from '../view/viewport';

/** How many runs this launch has started (for the log). */
let gameRuns = 0;

/** The meadow and the round. The shop lives in HudScene. */
export class GameScene extends Phaser.Scene {
  private readonly stepper = new FixedStepper();
  private world!: World;
  private actors: ActorView | undefined;
  private idleFor = 0;
  private announced = false;
  private runNumber = 0;
  private lastSignature = '';

  constructor() {
    super('Game');
  }

  create(): void {
    audioBus.setTrack('play');
    // Phaser reuses this scene object for every map, so each new run must start these afresh.
    // Without this, a second map never showed its win or lose screen.
    this.announced = false;
    this.registry.set('earned', []);
    this.registry.set('newStickers', []);
    this.idleFor = 0;
    this.actors = undefined;
    const run = this.registry.get('run') as RunRequest | undefined;
    // The Daily Surprise map is not in the data files: it is made from its date, which is in its id.
    const data = dataForMap(loadGameData(), run?.autosave?.mapId ?? run?.mapId ?? 'meadow');
    const debug = debugNow();
    this.world = run?.autosave
      ? fromAutosave(run.autosave, data)
      : new World(data, run?.mapId ?? 'meadow', run?.difficultyId ?? 'easy', { debug: simDebugOf(debug) });
    this.world.debug = simDebugOf(debug);
    this.world.holdSeeds();
    this.world.setBackpack((this.registry.get('save') as SaveData | undefined)?.powerups);
    this.lastSignature = playSignature(this.world);
    this.logRunStart(run);
    this.stepper.boost = debug.extraSpeed ? EXTRA_SPEED : 1;
    const map = this.world.map;
    const extraHearts = devHeartOverride(window.location.search, import.meta.env.DEV);
    if (extraHearts !== null) this.world.hearts = extraHearts;
    const settings = this.registry.get('settings') as Settings | undefined;
    if (settings) this.world.autoStart = settings.autoStart;
    this.stepper.speed = 1;
    // The camera stays on the 1600 x 1200 safe area; the board is already baked out past it.
    bindView(this);
    this.registry.set('world', this.world);
    this.registry.set('rangeUid', 0);
    // A theme that does not ship with the game loads its picture kit first (a moment, once).
    ensureKit(this, map.theme, () => {
      let board = drawBoard(this, this.world, map);
      // A baked picture lives only in graphics memory. When the iPad drops that memory (for example after
      // switching apps), the map went plain green: bake it again once the graphics come back.
      const rebake = (): void => {
        board.destroy();
        board = drawBoard(this, this.world, map);
      };
      this.game.renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, rebake);
      this.events.once('shutdown', () => this.game.renderer.off(Phaser.Renderer.Events.RESTORE_WEBGL, rebake));
      this.actors = new ActorView(this);
      this.scene.launch('Hud');
    });
  }

  update(_time: number, delta: number): void {
    if (!this.actors) return;
    this.stepper.speed = this.world.speed;
    const steps = this.stepper.advance(delta / 1000);
    for (let n = 0; n < steps; n++) this.world.tick(STEP);
    this.rememberSave();
    this.rememberPlay();
    this.rememberBackpack();
    this.announceEnd();
    const rangeUid = Number(this.registry.get('rangeUid') ?? 0);
    // Animations run on game time: x2/x3 and the debug speed-up speed them up, and pause (speed 0) freezes them.
    this.actors.sync(this.world, rangeUid, delta * this.stepper.speed * this.stepper.boost);
    if (this.world.autoStart && this.world.phase === 'idle') {
      this.idleFor += delta / 1000;
      if (this.idleFor >= 1.5) {
        this.idleFor = 0;
        this.world.dispatch({ type: 'startRound' });
      }
    } else {
      this.idleFor = 0;
    }
  }

  /** Write the autosave when a round ends, and a star when the meadow is won. */
  private rememberSave(): void {
    const ended = this.world.events.some(
      (event) =>
        event.type === 'roundStarted' ||
        event.type === 'roundEnded' ||
        event.type === 'victory' ||
        event.type === 'defeat',
    );
    if (!ended) return;
    // Wins always count (stars, best, stickers), even with test switches on: a switch left on must never hide a child's progress.
    const current = this.registry.get('save') as SaveData | undefined;
    if (!current) return;
    const next: SaveData = { ...current, stars: { ...current.stars }, best: { ...current.best }, autosave: this.world.autosave };
    if (this.world.events.some((event) => event.type === 'victory')) {
      const mapId = this.world.map.id;
      const day = dateOfDailyId(mapId);
      const won = starsForWin(this.world.hearts, this.world.startHearts);
      // The Daily Surprise changes every day, so it keeps no stars; its prize is a dated sticker (not for a preview of a later day).
      let beat = false;
      if (day === null) {
        const previous = next.stars[mapId] ?? { easy: false, normal: false };
        next.stars[mapId] = { ...previous, [this.world.difficultyId]: true };
        beat = won > (next.best[mapId] ?? 0);
        next.best[mapId] = Math.max(next.best[mapId] ?? 0, won) as 1 | 2 | 3;
      }
      // A win earns power-ups. The Victory screen shows them; rememberBackpack saves the new counts.
      const award = awardWin(this.world.backpack, { newBest: beat }, mulberry32(Math.floor(this.world.rng() * 0x7fffffff)));
      this.world.backpack = award.backpack;
      next.powerups = { ...award.backpack };
      this.registry.set('earned', award.won);
      // A win earns the map's sticker (and the gold one with 3 stars). The Victory screen shows them.
      const stickers = earnStickers(next.stickers ?? {}, winFacts(mapId, won), today(), winStickerDefs(mapId, today()));
      next.stickers = stickers.book;
      this.registry.set('newStickers', stickers.fresh.map((def) => def.id));
      next.tutorialDone = true;
      if (stickers.fresh.length > 0) log('stickers', 'earned on win', { ids: stickers.fresh.map((def) => def.id) });
      next.autosave = null; // a won map has nothing to resume
    }
    this.registry.set('save', next);
    void askToPersist();
    void gameSave().then((store) => store.save(next, 'round progress'));
  }

  /**
   * Save the run after anything the player does in it (a friend placed, moved, upgraded, sold or re-aimed, a power-up used),
   * not only at round boundaries. The store writes at most once a second and keeps the last one.
   * Mid-round, the saved run restarts that round from its start with these friends (see liveAutosave).
   */
  private rememberPlay(): void {
    const signature = playSignature(this.world);
    if (signature === this.lastSignature) return;
    this.lastSignature = signature;
    if (changesRun(debugNow())) return;
    if (this.world.phase !== 'idle' && this.world.phase !== 'running') return;
    const current = this.registry.get('save') as SaveData | undefined;
    if (!current) return;
    const next: SaveData = { ...current, autosave: liveAutosave(this.world), powerups: { ...this.world.backpack } };
    this.registry.set('save', next);
    void gameSave().then((store) => store.save(next, 'run: player action'));
  }

  private logRunStart(run: RunRequest | undefined): void {
    gameRuns += 1;
    this.runNumber = gameRuns;
    this.registry.set('runNumber', gameRuns);
    const world = this.world;
    const profiles = (this.registry.get('profiles') as Profiles | undefined) ?? defaultProfiles();
    log('run', `run #${this.runNumber} start`, {
      map: world.map.id,
      daily: dateOfDailyId(world.map.id),
      difficulty: world.difficultyId,
      player: currentPlayer(profiles).id,
      from: run?.autosave ? 'autosave (continue)' : 'fresh',
      round: world.round,
      shown: `${world.round - world.firstRound + 1}/${world.lastRound - world.firstRound + 1}`,
      seeds: world.seeds,
      hearts: world.hearts,
      friends: world.towers.length,
    });
  }

  /** A used power-up leaves the backpack for good: save the counts. A run with test switches on keeps its own. */
  private rememberBackpack(): void {
    // Compare counts, not events: the Hud clears world.events before this scene would see a use made by a tap there.
    if (changesRun(debugNow())) return;
    const current = this.registry.get('save') as SaveData | undefined;
    if (!current) return;
    const saved = current.powerups ?? {};
    if (Object.keys(this.world.backpack).every((id) => saved[id] === this.world.backpack[id])) return;
    const next: SaveData = { ...current, powerups: { ...this.world.backpack } };
    this.registry.set('save', next);
    void gameSave().then((store) => store.save(next, 'backpack counts'));
  }

  private announceEnd(): void {
    if (this.announced) return;
    const phase = this.world.phase;
    if (phase !== 'victory' && phase !== 'defeat') return;
    this.announced = true;
    log('run', `run #${this.runNumber} ${phase} screen opens`);
    this.world.dispatch({ type: 'setSpeed', speed: 0 });
    if (this.scene.isActive('Hud')) this.scene.get('Hud').input.enabled = false;
    this.scene.launch(phase === 'victory' ? 'Victory' : 'Defeat');
  }
}
