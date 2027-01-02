import { towerAtPoint } from '../ui/towerHit';
import Phaser from 'phaser';
import { log, logWarn } from '../../platform/log';
import { eventLogLines } from '../eventLog';
import { starsForWin } from '../../sim/stars';
import { loadGameData } from '../../data/load';
import { audioBus, throwSound } from '../../audio/audio';
import { speak } from '../../audio/speech';
import { powerupsData } from '../../data/powerups';
import { anyDebug, debugNow } from '../../save/debug';
import { placementData } from '../../data/placement';
import type { Settings } from '../../save/types';
import { bossPicture, friendFrame } from '../art';
import { SEED_KEY, glyphKey } from '../ui/icons';
import type { Glyph } from '../ui/icons';
import { contentOf, inkText, roundButton, slice, woodText } from '../ui/menu';
import { centerGroup, centerOf, insetRect, opticalY, stackTops } from '../ui/place';
import { MOD_HELMET, MOD_SNEAKY } from '../../sim/pools';
import { layerHp } from '../../sim/stats';
import { canPlace } from '../../sim/systems/commands';
import { nearestValidSpot } from '../../sim/systems/snap';
import { priceOf } from '../../sim/systems/economy';
import type { World } from '../../sim/world';
import {
  BACK_BOX,
  BOARD_TAP,
  CONFIRM_SIZE,
  HEARTS_BOX,
  MOVE_BOX,
  ROUND_BOX,
  hudLayout,
  shopCardBox,
} from '../ui/layout';
import type { HudLayout } from '../ui/layout';
import { bindView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';
import { UpgradePanel } from '../ui/UpgradePanel';
import { PowerupBar } from '../ui/PowerupBar';
import { PowerupFx } from '../ui/PowerupFx';
import { powerupRefusal } from '../../sim/systems/powerups';
import { HelpHand, markTutorialDone } from '../ui/HelpHand';
import { helpStartStep } from '../ui/helpSteps';
import type { HelpStep } from '../ui/helpSteps';
import type { SaveData } from '../../save/types';
import { awardLiveStickers } from '../ui/StickerEarn';

const DRAG_START = 36;
/** Counter planks across the top-left: icon and number sit on the middle of the plank's wooden body. */
const PLANK = { y: 6, w: 300, h: 92 };
const PLANK_X = [14, 324] as const;
const COUNTER_ICON = 54;
const COUNTER_TEXT = 54;
/** The boss health bar: a wooden plank with the boss's picture and a fill bar (design units, before the UI scale). */
const BOSS_BAR = { w: 500, h: 92, portrait: 112, pad: 26, track: 34 };
/** Where the counters end on the left; the bar centers between here and the shop strip. */
const COUNTERS_END = 640;

interface BossBar {
  root: Phaser.GameObjects.Container;
  portrait: Phaser.GameObjects.Image;
  fill: Phaser.GameObjects.Rectangle;
  shine: Phaser.GameObjects.Rectangle;
  notch: Phaser.GameObjects.Rectangle;
  trackW: number;
  scale: number;
  uid: number;
  shown: number;
  enemyId: string;
}

interface Card {
  id: string;
  root: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.NineSlice;
  face: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.NineSlice;
  price: Phaser.GameObjects.Text;
  acorn: Phaser.GameObjects.Image;
  shownPrice: string;
  baseX: number;
  shake: number;
  poor: boolean | null;
}

interface Ghost {
  x: number;
  y: number;
  dragging: boolean;
}

/** Shop, counters, and the Play button. Drawn over the meadow. */
export class HudScene extends Phaser.Scene {
  private world!: World;
  private cards: Card[] = [];
  private seedsText!: Phaser.GameObjects.Text;
  private heartsText!: Phaser.GameObjects.Text;
  private heartsRoot!: Phaser.GameObjects.Container;
  private roundText!: Phaser.GameObjects.Text;
  private playDisc!: Phaser.GameObjects.Image;
  private playMark!: Phaser.GameObjects.Image;
  private playLook = '';
  private hintBox = { x: 20, y: 112 };
  private pickedId: string | null = null;
  private pressed: { id: string; x: number; y: number } | null = null;
  private ghostPoint: Ghost | null = null;
  private ghostImage!: Phaser.GameObjects.Image;
  private ghostRange!: Phaser.GameObjects.Graphics;
  /** Soft green dots over every spot the picked friend may stand on. Redrawn only when the picture would change. */
  private glow!: Phaser.GameObjects.Graphics;
  private glowKey = '';
  private checkRoot!: Phaser.GameObjects.Container;
  private cancelRoot!: Phaser.GameObjects.Container;
  private seenHearts = 0;
  private heartShake = 0;
  private fast = false;
  private panel!: UpgradePanel;
  private playRoot!: Phaser.GameObjects.Container;
  private pauseRoot!: Phaser.GameObjects.Container;
  private backRoot!: Phaser.GameObjects.Container;
  private moveRoot!: Phaser.GameObjects.Container;
  /** The friend being carried to a new spot (0 = none), and the pointer press that started it. */
  private movingUid = 0;
  private moveDownTime = -1;
  private springing = false;
  private hintPlate!: Phaser.GameObjects.NineSlice;
  private hintText!: Phaser.GameObjects.Text;
  private help: HelpHand | null = null;
  private helpStep: HelpStep | null = null;
  private lay!: HudLayout;
  private ctx!: ViewContext;
  private leftRoot!: Phaser.GameObjects.Container;
  private strip!: Phaser.GameObjects.Container;
  private markSize = CONFIRM_SIZE;
  private bossBar: BossBar | null = null;
  /** The big boss picture that zooms in when a boss walks in, while it is on screen. */
  private bossAnnounce: Phaser.GameObjects.Container | null = null;
  private powerBar: PowerupBar | null = null;
  /** The power-up being previewed (waiting for the check mark), or null. */
  private previewId: string | null = null;
  /** Game speed to go back to when a power-up preview ends (the game holds still while choosing). */
  private previewResume: 0 | 1 | 2 | 3 | null = null;
  /** Pointer-down time of the tap that opened the preview, so that same tap does not also reach the board and cancel it. */
  private previewDownAt = -1;
  /** Golden Acorn: the friend chosen to receive it, or null. */
  private acornFriend: number | null = null;
  private fx: PowerupFx | null = null;
  private useCheck!: Phaser.GameObjects.Container;
  private useCancel!: Phaser.GameObjects.Container;
  private seedIcon!: Phaser.GameObjects.Image;
  private heartIcon!: Phaser.GameObjects.Image;
  /** Centres of the counter pictures inside the left group, before its scale. */
  private seedLocal = { x: 0, y: 0 };
  private heartLocal = { x: 0, y: 0 };

  constructor() {
    super({ key: 'Hud', active: false });
  }

  create(): void {
    const world = this.registry.get('world') as World | undefined;
    if (!world) throw new Error('Hud: world was not ready');
    this.world = world;
    this.seenHearts = world.hearts;
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    const save = this.registry.get('save') as SaveData | undefined;
    this.helpStep = helpStartStep(save?.tutorialDone ?? true, world.round);

    // Everything is drawn from the screen's edges, and drawn again whenever the screen changes shape.
    bindView(this, { rebuild: (ctx) => this.build(ctx) });

    this.input.on('pointerdown', () => audioBus.unlock());
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.onMove(pointer));
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => this.onUp(pointer));
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onBoard(pointer));
  }

  /** Draw every piece for this screen. The play state (picked friend, help step, speed) is kept. */
  private build(ctx: ViewContext): void {
    this.ctx = ctx;
    this.lay = hudLayout(ctx.view, ctx.uiScale);
    this.cards = [];
    this.bossBar = null;
    this.bossAnnounce?.destroy();
    this.bossAnnounce = null;
    this.markSize = CONFIRM_SIZE * ctx.uiScale;
    this.playLook = '';
    this.leftRoot = this.add.container(this.lay.left.x, this.lay.left.y).setScale(this.lay.left.s).setDepth(12);
    this.strip = this.add.container(0, 0).setDepth(12);
    this.drawShopFrame();
    this.drawBanner();
    this.drawHint();
    this.drawBossBar();
    this.drawDebugBadge();
    this.drawCounters();
    this.drawPause();
    this.drawPlay();
    this.drawCards();
    this.drawBack();
    this.drawGhost();
    this.drawPowerups();
    this.panel = new UpgradePanel(this, this.lay);
    this.strip.add(this.panel.root);
    this.strip.add(this.backRoot);
    this.strip.add(this.moveRoot);
    this.help = null;
    if (this.helpStep && this.helpStep !== 'done') {
      this.help = new HelpHand(this, this.helpStep, () => markTutorialDone(this.registry), this.lay);
    }
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.panel.tick(this.world, dt);
    this.syncSelection();
    this.refreshCards();
    this.refreshPlay();
    this.refreshGhost();
    this.stepShake(dt);
    this.floatPops();
    this.playSounds();
    this.refreshHint();
    this.refreshBossBar(dt);
    this.updateHelp();
    this.powerBar?.sync(this.world, dt);
    this.refreshPowerPreview();
    this.applyButtonSize();
    awardLiveStickers(this, this.world, this.ctx.view);
    this.logSimEvents();
    this.world.events.length = 0;
  }

  /** Write this frame's sim events into the log. Done here, just before the list is cleared, so none are missed. */
  private logSimEvents(): void {
    const world = this.world;
    if (world.events.length === 0) return;
    try {
      const data = loadGameData();
      const lines = eventLogLines(world.events, {
        tag: `run #${Number(this.registry.get('runNumber') ?? 0)}`,
        mapId: world.map.id,
        first: world.firstRound,
        total: world.lastRound - world.firstRound + 1,
        seeds: world.seeds,
        hearts: world.hearts,
        friends: world.towers.length,
        enemies: world.groups.reduce((sum, group) => sum + group.count, 0),
        bosses: world.bossQueue.map((boss) => boss.id),
        round: world.round,
        stars: starsForWin(world.hearts, world.startHearts),
        isBoss: (id) => data.enemiesById.get(id)?.boss !== undefined,
        backpack: world.backpack,
      });
      for (const line of lines) {
        if (line.level === 'warn') logWarn(line.category, line.message, line.data);
        else log(line.category, line.message, line.data);
      }
    } catch {
      // logging must never stop the game
    }
  }

  /** Turn what the player has done into help events. */
  private updateHelp(): void {
    const help = this.help;
    if (!help) return;
    if (!help.active) {
      this.help = null;
      this.helpStep = 'done';
      return;
    }
    help.send(this.pickedId !== null ? 'selectCard' : 'clearPick');
    if (this.world.towers.length > 0) help.send('placed');
    if (this.world.phase === 'running') help.send('roundStarted');
    this.helpStep = help.current;
  }

  private drawBanner(): void {
    for (const x of PLANK_X) this.leftRoot.add(slice(this, 'plank', x, PLANK.y, PLANK.w, PLANK.h));
  }

  private drawHint(): void {
    this.hintPlate = slice(this, 'parchment', this.hintBox.x, this.hintBox.y, 400, 72).setVisible(false);
    this.hintText = this.add
      .text(0, 0, '', inkText(26, { wordWrap: { width: 1000 }, align: 'center' }))
      .setOrigin(0.5);
    this.leftRoot.add([this.hintPlate, this.hintText]);
  }

  private refreshHint(): void {
    const settings = this.registry.get('settings') as Settings | undefined;
    const hintsOn = settings?.gameHints !== false;
    let line = '';
    if (hintsOn && this.world.phase === 'running') {
      const round = this.world.source.rounds.find((entry) => entry.round === this.world.round);
      if (round?.hint) line = round.hint;
      const hidden = this.world.enemies.aliveIndices.some((index) => (this.world.enemies.mods[index]! & MOD_SNEAKY) !== 0);
      const sees = this.world.towers.some((tower) => tower.attack.seesSneaky);
      if (hidden && !sees) {
        line = 'See-through gloops sneak by. Upgrade the squirrel to Keen Eyes, or the penguin to Bright Ring.';
      }
    }
    this.hintText.setText(line);
    this.hintPlate.setVisible(line !== '');
    if (!line) return;
    const w = Math.max(200, this.hintText.width + 64);
    const h = Math.max(72, this.hintText.height + 44);
    this.hintPlate.setSize(w, h);
    const body = contentOf('parchment', w, h);
    const c = centerOf(body);
    this.hintText.setPosition(this.hintBox.x + c.x, this.hintBox.y + c.y + opticalY(26));
  }

  /** Built once per layout, hidden until a boss walks in. */
  /** A small red tag while any debug switch is on, so it is never on by accident. */
  private drawDebugBadge(): void {
    if (!anyDebug(debugNow())) return;
    const view = this.ctx.view;
    this.add
      .text((view.left + view.right) / 2, view.top + 8, 'DEBUG', woodText(28, { backgroundColor: '#c62828' }))
      .setOrigin(0.5, 0)
      .setDepth(40)
      .setAlpha(0.9);
  }

  private drawBossBar(): void {
    const lay = this.lay;
    const u = lay.left.s;
    const room = lay.stripLeft - (lay.left.x + COUNTERS_END * u) - 24 * u;
    const scale = Math.min(u, Math.max(0.5, room / BOSS_BAR.w));
    const left = lay.left.x + COUNTERS_END * u + (room - BOSS_BAR.w * scale) / 2 + 12 * u;
    const { w, h, portrait, pad, track } = BOSS_BAR;
    const plank = slice(this, 'plank', 0, 0, w, h);
    const body = contentOf('plank', w, h);
    const cy = centerOf(body).y;
    const trackX = portrait + 4;
    const trackW = w - trackX - pad;
    const slot = this.add.rectangle(trackX + trackW / 2, cy, trackW + 8, track + 8, 0x3b2410).setOrigin(0.5);
    const empty = this.add.rectangle(trackX + trackW / 2, cy, trackW, track, 0x6d4c2f).setOrigin(0.5);
    const fill = this.add.rectangle(trackX, cy, trackW, track, 0xe53935).setOrigin(0, 0.5);
    const shine = this.add.rectangle(trackX, cy - track * 0.22, trackW, track * 0.28, 0xffffff, 0.35).setOrigin(0, 0.5);
    const notch = this.add.rectangle(trackX, cy, 5, track + 8, 0xfff8e1).setOrigin(0.5).setVisible(false);
    const face = this.add.image(portrait / 2 - 4, h / 2, bossPicture(this.textures, this.world.source.enemies.find((e) => e.boss)?.id ?? 'big_berry'));
    const root = this.add.container(left, lay.left.y + 4 * u, [plank, slot, empty, fill, shine, notch, face]).setScale(scale).setDepth(12);
    root.setVisible(false);
    this.bossBar = { root, portrait: face, fill, shine, notch, trackW, scale, uid: 0, shown: 1, enemyId: '' };
  }

  /** The bar shows while a boss is alive: it slides in with the portrait bouncing, and the fill follows its health. */
  private refreshBossBar(dt: number): void {
    const bar = this.bossBar;
    if (!bar) return;
    const world = this.world;
    const pool = world.enemies;
    let found = -1;
    for (const index of pool.aliveIndices) {
      if (world.enemyList[pool.type[index]!]!.boss) {
        found = index;
        break;
      }
    }
    if (found >= 0) audioBus.setTrack('boss');
    else if (world.phase !== 'victory' && world.phase !== 'defeat') audioBus.setTrack('play');
    if (found < 0) {
      bar.root.setVisible(false);
      bar.uid = 0;
      return;
    }
    const def = world.enemyList[pool.type[found]!]!;
    const uid = pool.uid[found]!;
    if (uid !== bar.uid) {
      bar.uid = uid;
      bar.shown = 1;
      this.introduceBoss(bar, def.id, def.color);
    }
    // King Jelly's bar covers both phases: the helmet's extra health plus the King's own.
    const base = layerHp(def, 0, world.blimpHpMult);
    const phases = def.boss?.move === 'phases';
    const total = phases ? base * 3 : base;
    const left = phases && (pool.mods[found]! & MOD_HELMET) !== 0 ? pool.hp[found]! + base : pool.hp[found]!;
    const target = Math.max(0, Math.min(1, left / total));
    bar.shown += (target - bar.shown) * Math.min(1, dt * 8);
    if (Math.abs(bar.shown - target) < 0.002) bar.shown = target;
    const width = Math.max(1, bar.trackW * bar.shown);
    bar.fill.setSize(width, bar.fill.height);
    bar.shine.setSize(width, bar.shine.height);
    bar.notch.setVisible(phases).setX(bar.fill.x + (bar.trackW * base) / total);
  }

  /**
   * A big boss picture zooms into the middle of the board with a drum roll, holds a moment, then shrinks and flies to the boss bar.
   * With effects turned off the picture still shows (it only stops the extra sparkles).
   */
  private announceBoss(enemyId: string): void {
    const bar = this.bossBar;
    if (!bar) return;
    this.bossAnnounce?.destroy();
    const area = this.world.map.playArea;
    const cx = area.x + area.width / 2;
    const cy = area.y + area.height / 2;
    const image = this.add.image(0, 0, bossPicture(this.textures, enemyId));
    const frame = image.frame;
    const big = Math.min(area.width, area.height) * 0.62;
    const fit = big / Math.max(frame.width, frame.height);
    const root = this.add.container(cx, cy, [image]).setDepth(30).setScale(0.05).setAlpha(0);
    this.bossAnnounce = root;
    const effects = Number(this.registry.get('effectsScale') ?? 100);
    if (effects > 0) {
      const halo = this.add.circle(0, 0, big * 0.62, 0xfff3b0, 0.35);
      root.addAt(halo, 0);
      this.tweens.add({ targets: halo, scale: 1.25, alpha: 0.1, duration: 500, yoyo: true, repeat: 1 });
    }
    const finish = (): void => {
      if (this.bossAnnounce === root) this.bossAnnounce = null;
      root.destroy();
    };
    this.tweens.add({
      targets: root,
      scale: fit,
      alpha: 1,
      duration: 880,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        if (!root.scene) return;
        if (effects > 0) this.cameras.main.shake(260, 0.006);
        // Hold (with a little thump), then fly to the boss bar and shrink.
        this.tweens.add({ targets: root, scale: fit * 1.08, duration: 150, yoyo: true });
        this.tweens.add({
          targets: root,
          delay: 1200,
          duration: 550,
          ease: 'Cubic.easeInOut',
          x: bar.root.x + (BOSS_BAR.portrait / 2 - 4) * bar.scale,
          y: bar.root.y + (BOSS_BAR.h / 2) * bar.scale,
          scale: (BOSS_BAR.portrait * 1.05 * bar.scale) / Math.max(frame.width, frame.height),
          onComplete: finish,
        });
      },
    });
  }

  private introduceBoss(bar: BossBar, enemyId: string, color: string): void {
    bar.portrait.setTexture(bossPicture(this.textures, enemyId));
    const size = BOSS_BAR.portrait * 1.05;
    const frame = bar.portrait.frame;
    const fit = size / Math.max(frame.width, frame.height);
    bar.portrait.setScale(fit);
    bar.fill.setFillStyle(Number.parseInt(color.slice(1), 16));
    bar.root.setVisible(true);
    const effects = Number(this.registry.get('effectsScale') ?? 100);
    this.tweens.killTweensOf([bar.root, bar.portrait]);
    if (effects <= 0) return;
    const rest = bar.root.y;
    bar.root.setY(rest - 160);
    this.tweens.add({ targets: bar.root, y: rest, duration: 450, ease: 'Back.easeOut' });
    bar.portrait.setScale(fit * 1.6);
    this.tweens.add({ targets: bar.portrait, scale: fit, duration: 700, delay: 250, ease: 'Bounce.easeOut' });
  }

  private drawShopFrame(): void {
    // Wider than the strip and pushed off the right, top and bottom so only the left rim shows.
    const f = this.lay.frame;
    this.strip.add(slice(this, 'board', f.x, f.y, f.w, f.h));
  }

  private drawCounters(): void {
    const body = contentOf('plank', PLANK.w, PLANK.h);
    const cy = PLANK.y + centerOf(body).y;
    const pad = 26;
    const iconX = (plank: number): number => plank + body.x + pad + COUNTER_ICON / 2;
    const textX = (plank: number): number => iconX(plank) + COUNTER_ICON / 2 + 14;
    const textY = cy + opticalY(COUNTER_TEXT);

    const seedIcon = this.add.image(iconX(PLANK_X[0]), cy, SEED_KEY).setDisplaySize(COUNTER_ICON, COUNTER_ICON);
    this.seedsText = this.add.text(textX(PLANK_X[0]), textY, '', woodText(COUNTER_TEXT)).setOrigin(0, 0.5);
    this.leftRoot.add([seedIcon, this.seedsText]);
    this.seedIcon = seedIcon;
    this.seedLocal = { x: iconX(PLANK_X[0]), y: cy };
    this.heartLocal = { x: iconX(PLANK_X[1]), y: cy };

    // The hearts group shakes as one when a heart is lost; it is placed from its own left edge.
    this.heartsRoot = this.add.container(HEARTS_BOX.x, 0);
    this.leftRoot.add(this.heartsRoot);
    const left = PLANK_X[1];
    const dx = HEARTS_BOX.x;
    this.heartIcon = this.add.image(iconX(left) - dx, cy, glyphKey('heart')).setDisplaySize(COUNTER_ICON, COUNTER_ICON);
    this.heartsRoot.add(this.heartIcon);
    this.heartsText = this.add.text(textX(left) - dx, textY, '', woodText(COUNTER_TEXT)).setOrigin(0, 0.5);
    this.heartsRoot.add(this.heartsText);

    const tagPlate = slice(this, 'parchment', 0, 0, ROUND_BOX.w, ROUND_BOX.h);
    const tag = centerOf(insetRect(ROUND_BOX.w, ROUND_BOX.h, { l: 6, t: 10, r: 10, b: 7 }));
    const cx = tag.x;
    const top = 10;
    const rows = stackTops(top, ROUND_BOX.h - 17, [18, 30], 0);
    const roundLabel = this.add.text(cx, rows[0]! + 9 + opticalY(15), 'ROUND', inkText(15, { color: '#8a5a2b' })).setOrigin(0.5);
    this.roundText = this.add.text(cx, rows[1]! + 15 + opticalY(26), '', inkText(26)).setOrigin(0.5);
    const round = this.lay.round;
    this.strip.add(this.add.container(round.x, round.y, [tagPlate, roundLabel, this.roundText]).setScale(round.s));
  }

  private drawPause(): void {
    const at = this.lay.pause;
    const button = roundButton(this, at.x + at.w / 2, at.y + at.h / 2, 100 * at.s, 'pause', () => this.pause());
    this.pauseRoot = button.root;
    this.strip.add(this.pauseRoot);
  }

  private drawPlay(): void {
    const at = this.lay.play;
    const button = roundButton(this, at.x + at.w / 2, at.y + at.h / 2, 184 * at.s, 'play', () => this.onPlay());
    this.playRoot = button.root;
    this.strip.add(this.playRoot);
    this.playDisc = button.disc;
    this.playMark = button.mark;
  }

  /** Swap the icon and disc tint on the Play button. Only touches the pictures when the look changes. */
  private lookPlay(glyph: Glyph, discTint: number): void {
    const look = `${glyph}/${discTint}`;
    if (look === this.playLook) return;
    this.playLook = look;
    this.playMark.setTexture(glyphKey(glyph));
    this.playDisc.setTint(discTint);
  }

  private drawBack(): void {
    // Back is just the leaf disc (no word), so Back and Move fit side by side on one row.
    const plate = slice(this, 'plank', 2, 2, BACK_BOX.w - 4, BACK_BOX.h - 4);
    const body = contentOf('plank', BACK_BOX.w - 4, BACK_BOX.h - 4);
    const c = centerOf(body);
    const disc = 76;
    const leaf = this.add.image(2 + c.x, 2 + c.y, 'ui/btn_back').setDisplaySize(disc, disc);
    const hit = this.add.rectangle(BACK_BOX.w / 2, BACK_BOX.h / 2, BACK_BOX.w, BACK_BOX.h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => {
      this.registry.set('rangeUid', 0);
    });
    this.backRoot = this.add.container(this.lay.back.x, this.lay.back.y, [plate, leaf, hit]).setScale(this.lay.back.s);
    this.backRoot.setVisible(false);
    this.drawMove();
  }

  /** The Move button: four small arrows pointing out from the middle of a plank. */
  private drawMove(): void {
    const plate = slice(this, 'plank', 2, 2, MOVE_BOX.w - 4, MOVE_BOX.h - 4);
    const c = centerOf(contentOf('plank', MOVE_BOX.w - 4, MOVE_BOX.h - 4));
    const cx = 2 + c.x;
    const cy = 2 + c.y;
    const arrows = [0, 90, 180, 270].map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return this.add
        .image(cx + Math.cos(rad) * 22, cy + Math.sin(rad) * 22, glyphKey('arrowRight'))
        .setDisplaySize(44, 44)
        .setAngle(deg);
    });
    const hit = this.add.rectangle(MOVE_BOX.w / 2, MOVE_BOX.h / 2, MOVE_BOX.w, MOVE_BOX.h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.beginMove(pointer));
    this.moveRoot = this.add.container(this.lay.move.x, this.lay.move.y, [plate, ...arrows, hit]).setScale(this.lay.move.s);
    this.moveRoot.setVisible(false);
  }

  private drawCards(): void {
    const towers = this.world.source.towers.slice(0, 5);
    towers.forEach((tower, index) => {
      const box = shopCardBox(index);
      const at = this.lay.cards[index]!;
      // A tinted copy of the frame, a little bigger, behind the card: the gold "picked" glow.
      const glow = slice(this, 'frame', -10, -10, box.w + 20, box.h + 20).setTint(0xffd24a).setVisible(false);
      const frame = slice(this, 'frame', 0, 0, box.w, box.h);
      const open = contentOf('frame', box.w, box.h);
      const faceSize = 80;
      const rowH = 26;
      const [faceTop, rowTop] = stackTops(open.y, open.h, [faceSize, rowH], 2);
      const cx = open.x + open.w / 2;
      const face = this.add.image(cx, faceTop! + faceSize / 2, friendFrame(tower.id, 'base', 'idle', 0));
      face.setDisplaySize(faceSize, faceSize);
      const acorn = this.add.image(0, rowTop! + rowH / 2, SEED_KEY).setDisplaySize(28, 28);
      const price = this.add.text(0, rowTop! + rowH / 2 + opticalY(30), '', inkText(30)).setOrigin(0, 0.5);
      const hit = this.add.rectangle(box.w / 2, box.h / 2, box.w, box.h, 0xffffff, 0.001);
      hit.setInteractive({ useHandCursor: false });
      const root = this.add.container(at.x, at.y, [glow, frame, face, acorn, price, hit]).setScale(at.s);
      this.strip.add(root);
      hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.pressCard(tower.id, pointer));
      this.cards.push({ id: tower.id, root, frame, face, glow, price, acorn, shownPrice: '', baseX: at.x, shake: 0, poor: null });
    });
  }

  private drawGhost(): void {
    this.glow = this.add.graphics().setDepth(17);
    this.glowKey = '';
    this.ghostRange = this.add.graphics().setDepth(18);
    this.ghostImage = this.add.image(0, 0, friendFrame('acorn_squirrel', 'base', 'idle', 0)).setDepth(19).setVisible(false);
    this.checkRoot = this.mark(true);
    this.cancelRoot = this.mark(false);
    this.checkRoot.setVisible(false);
    this.cancelRoot.setVisible(false);
  }

  private mark(check: boolean): Phaser.GameObjects.Container {
    const button = roundButton(this, this.markSize / 2, this.markSize / 2, this.markSize, check ? 'check' : 'cross', () => {
      if (check) this.confirmGhost();
      else this.clearPick();
    });
    const root = button.root.setDepth(22);
    root.setSize(this.markSize, this.markSize);
    return root;
  }

  private blocked(): boolean {
    return (
      this.scene.isActive('Pause') ||
      this.scene.isActive('Settings') ||
      this.scene.isActive('Victory') ||
      this.scene.isActive('Defeat')
    );
  }

  private pressCard(id: string, pointer: Phaser.Input.Pointer): void {
    if (this.blocked()) return;
    if (this.movingUid !== 0) this.endMove();
    this.cancelPowerup();
    const price = this.priceOf(id);
    if (this.world.seeds < price) {
      const card = this.cards.find((entry) => entry.id === id);
      if (card) card.shake = 0.35;
      return;
    }
    this.pressed = { id, x: pointer.worldX, y: pointer.worldY };
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (this.movingUid !== 0) {
      this.followPointer(pointer);
      return;
    }
    if (this.pickedId && this.ghostPoint?.dragging && !this.pressed) {
      if (pointer.isDown) {
        this.ghostPoint.x = pointer.worldX;
        this.ghostPoint.y = pointer.worldY;
      }
      return;
    }
    if (!this.pressed || !pointer.isDown) return;
    const dx = pointer.worldX - this.pressed.x;
    const dy = pointer.worldY - this.pressed.y;
    if (dx * dx + dy * dy < DRAG_START * DRAG_START) return;
    this.pickedId = this.pressed.id;
    this.ghostPoint = { x: pointer.worldX, y: pointer.worldY, dragging: true };
    this.registry.set('rangeUid', 0);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    if (this.movingUid !== 0) {
      if (this.ghostPoint?.dragging) this.dropMove(pointer);
      return;
    }
    if (this.ghostPoint?.dragging) {
      // Let go: the ghost stays out (nothing is bought until the check), snapped to a good spot nearby.
      if (this.overBoard(pointer)) this.setGhost(pointer.worldX, pointer.worldY);
      else this.ghostPoint = null;
      this.pressed = null;
      return;
    }
    if (this.pressed) {
      this.pickedId = this.pressed.id;
      this.pressed = null;
    }
  }

  /** Put the ghost down at a spot, sliding it to the nearest allowed spot when this one is not. */
  private setGhost(x: number, y: number): void {
    const def = this.world.towersById.get(this.pickedId ?? '');
    const spot = def
      ? nearestValidSpot(this.world, def, x, y, placementData.snapRadius, placementData.snapStep)
      : null;
    this.ghostPoint = { x: spot?.x ?? x, y: spot?.y ?? y, dragging: false };
    this.registry.set('rangeUid', 0);
  }

  private onBoard(pointer: Phaser.Input.Pointer): void {
    if (this.blocked() || this.pressed) return;
    if (this.movingUid !== 0) {
      this.pressMove(pointer);
      return;
    }
    if (pointer.worldX >= BOARD_TAP.right || pointer.worldY < BOARD_TAP.top) return;
    if (this.overMark(pointer.worldX, pointer.worldY)) return;
    if (this.help?.overSkip(pointer.worldX, pointer.worldY)) return;
    if (this.powerBar?.covers(pointer.worldX, pointer.worldY)) return;
    if (this.previewId) {
      if (pointer.downTime === this.previewDownAt) return;
      this.tapDuringPreview(pointer.worldX, pointer.worldY);
      return;
    }
    if (this.pickedId) {
      // A press on the board puts the ghost there (and a drag moves it); it settles when the finger lifts.
      this.ghostPoint = { x: pointer.worldX, y: pointer.worldY, dragging: true };
      this.registry.set('rangeUid', 0);
      return;
    }
    const tower = this.towerAt(pointer.worldX, pointer.worldY);
    this.registry.set('rangeUid', tower?.uid ?? 0);
    // Speak inside the tap itself: iPad Safari only allows speech from a gesture.
    if (tower) this.panel.announce(tower.uid, this.world.towersById.get(this.world.towers.find((entry) => entry.uid === tower.uid)?.towerId ?? '')?.say);
  }

  private confirmGhost(): void {
    if (this.movingUid !== 0) {
      this.dropMove(null);
      return;
    }
    if (!this.pickedId || !this.ghostPoint) return;
    if (!this.spotOk()) return;
    const result = this.world.dispatch({
      type: 'placeTower',
      towerId: this.pickedId,
      x: this.ghostPoint.x,
      y: this.ghostPoint.y,
    });
    if (result.ok && result.towerUid !== undefined) this.registry.set('rangeUid', result.towerUid);
    this.clearPick();
  }

  private clearPick(): void {
    if (this.movingUid !== 0) {
      this.endMove();
      return;
    }
    this.pickedId = null;
    this.ghostPoint = null;
    this.pressed = null;
  }

  /** Tap Move: the panel closes and the friend is lifted off its spot, ready to carry. */
  private beginMove(pointer: Phaser.Input.Pointer): void {
    if (this.blocked() || this.pickedId !== null || this.springing) return;
    const uid = Number(this.registry.get('rangeUid') ?? 0);
    const tower = this.world.towers.find((entry) => entry.uid === uid);
    if (!tower) return;
    this.movingUid = uid;
    this.moveDownTime = pointer.downTime;
    this.ghostPoint = { x: tower.x, y: tower.y, dragging: false };
    this.registry.set('rangeUid', 0);
    this.registry.set('movingUid', uid);
  }

  private overBoard(pointer: Phaser.Input.Pointer): boolean {
    return pointer.worldX < BOARD_TAP.right && pointer.worldY >= BOARD_TAP.top;
  }

  /** The lifted friend follows a finger that is down, or a mouse pointer moving over the board. */
  private followPointer(pointer: Phaser.Input.Pointer): void {
    if (this.springing || !this.ghostPoint || !this.overBoard(pointer)) return;
    if (!pointer.isDown && pointer.wasTouch) return;
    if (pointer.isDown && pointer.downTime === this.moveDownTime) return; // still the press on the Move button
    this.ghostPoint.x = pointer.worldX;
    this.ghostPoint.y = pointer.worldY;
  }

  /** A press on the board grabs the lifted friend; a press out in the shop strip cancels the move. */
  private pressMove(pointer: Phaser.Input.Pointer): void {
    if (this.springing || pointer.downTime === this.moveDownTime) return;
    if (this.overMark(pointer.worldX, pointer.worldY)) return;
    if (!this.overBoard(pointer)) {
      this.endMove();
      return;
    }
    this.ghostPoint = { x: pointer.worldX, y: pointer.worldY, dragging: true };
  }

  /** Let go: a legal spot moves the friend, anywhere else sends it back to where it was. */
  private dropMove(pointer: Phaser.Input.Pointer | null): void {
    if (this.springing || !this.ghostPoint) return;
    if (pointer) {
      this.ghostPoint.x = pointer.worldX;
      this.ghostPoint.y = pointer.worldY;
    }
    if (!this.moveSpotOk()) {
      const tower = this.world.towers.find((entry) => entry.uid === this.movingUid);
      const def = tower ? this.world.towersById.get(tower.towerId) : undefined;
      const spot = tower && def
        ? nearestValidSpot(this.world, def, this.ghostPoint.x, this.ghostPoint.y, placementData.snapRadius, placementData.snapStep, tower.uid)
        : null;
      if (!spot) {
        this.endMove();
        return;
      }
      this.ghostPoint.x = spot.x;
      this.ghostPoint.y = spot.y;
    }
    const uid = this.movingUid;
    const result = this.world.dispatch({ type: 'moveFriend', towerUid: uid, x: this.ghostPoint.x, y: this.ghostPoint.y });
    this.finishMove();
    if (result.ok) this.registry.set('rangeUid', uid);
  }

  /** Cancel: the friend springs back to its old spot, then the panel can open again. */
  private endMove(): void {
    const tower = this.world.towers.find((entry) => entry.uid === this.movingUid);
    const ghost = this.ghostPoint;
    if (!tower || !ghost || this.springing) {
      this.finishMove();
      return;
    }
    this.springing = true;
    this.tweens.add({
      targets: ghost,
      x: tower.x,
      y: tower.y,
      duration: 180,
      ease: 'Back.easeOut',
      onComplete: () => {
        const uid = this.movingUid;
        this.finishMove();
        this.registry.set('rangeUid', uid);
      },
    });
  }

  private finishMove(): void {
    this.movingUid = 0;
    this.moveDownTime = -1;
    this.springing = false;
    this.ghostPoint = null;
    this.registry.set('movingUid', 0);
  }

  private moveSpotOk(): boolean {
    const tower = this.world.towers.find((entry) => entry.uid === this.movingUid);
    const def = tower ? this.world.towersById.get(tower.towerId) : undefined;
    if (!tower || !def || !this.ghostPoint) return false;
    return canPlace(this.world, def, this.ghostPoint.x, this.ghostPoint.y, tower.uid);
  }

  private onPlay(): void {
    if (this.blocked()) {
      log('tap', 'Play/Fast ignored: an overlay is open');
      return;
    }
    if (this.world.phase === 'victory' || this.world.phase === 'defeat') return;
    log('tap', this.world.phase !== 'running' ? 'Play (start round)' : 'Fast toggle', { round: this.world.round, phase: this.world.phase });
    if (this.world.phase !== 'running') {
      this.world.dispatch({ type: 'setSpeed', speed: 1 });
      this.fast = false;
      this.world.dispatch({ type: 'startRound' });
      return;
    }
    this.fast = !this.fast;
    this.world.dispatch({ type: 'setSpeed', speed: this.fast ? 3 : 1 });
  }

  private pause(): void {
    if (this.blocked()) return;
    log('tap', 'Pause', { phase: this.world.phase });
    const running = this.world.phase === 'running';
    this.registry.set('pausedRound', running);
    this.registry.set('resumeSpeed', running && this.world.speed === 3 ? 3 : 1);
    if (running) this.world.dispatch({ type: 'setSpeed', speed: 0 });
    this.input.enabled = false;
    this.scene.launch('Pause');
  }

  private syncSelection(): void {
    const uid = Number(this.registry.get('rangeUid') ?? 0);
    const tower = this.world.towers.find((entry) => entry.uid === uid);
    if (uid !== 0 && !tower) this.registry.set('rangeUid', 0);
    if (this.movingUid !== 0 && !this.world.towers.some((entry) => entry.uid === this.movingUid)) this.finishMove();
    const open = Boolean(tower) && this.pickedId === null && this.movingUid === 0;
    for (const card of this.cards) card.root.setVisible(!open);
    this.panel.root.setVisible(open);
    this.backRoot.setVisible(open);
    this.moveRoot.setVisible(open);
    if (open && tower) this.panel.sync(this.world, tower);
  }

  private refreshCards(): void {
    for (const card of this.cards) {
      const price = String(this.priceOf(card.id));
      if (price !== card.shownPrice) {
        card.shownPrice = price;
        card.price.setText(price);
        // Acorn and price are one group, centered in the card's parchment opening.
        const open = contentOf('frame', card.frame.width, card.frame.height);
        const [acornX, priceX] = centerGroup([28, card.price.width], 8, open.x + open.w / 2);
        card.acorn.setX(acornX! + 14);
        card.price.setX(priceX!);
      }
      const poor = this.world.seeds < this.priceOf(card.id);
      if (poor !== card.poor) {
        card.poor = poor;
        card.root.setAlpha(poor ? 0.72 : 1);
        card.frame.setTint(poor ? 0x9a9a9a : 0xffffff);
        card.face.setTint(poor ? 0x777777 : 0xffffff);
        card.acorn.setTint(poor ? 0x9a9a9a : 0xffffff);
      }
      card.glow.setVisible(card.id === this.pickedId);
    }
  }

  private refreshPlay(): void {
    const running = this.world.phase === 'running';
    const over = this.world.phase === 'victory' || this.world.phase === 'defeat';
    if (over) this.lookPlay(running ? 'fastForward' : 'play', 0x9e9e9e);
    else if (running && this.fast) this.lookPlay('fastForward', 0xffa24a);
    else if (running) this.lookPlay('fastForward', 0xffffff);
    else this.lookPlay('play', 0xffffff);
    this.seedsText.setText(String(this.world.seeds));
    this.heartsText.setText(String(this.world.hearts));
    const first = this.world.firstRound;
    this.roundText.setText(`${this.world.round - first + 1} / ${this.world.lastRound - first + 1}`);
    if (this.world.hearts < this.seenHearts) this.heartShake = 0.4;
    this.seenHearts = this.world.hearts;
  }

  private refreshGhost(): void {
    const moving = this.movingUid !== 0;
    const show = (this.pickedId !== null || moving) && this.ghostPoint !== null;
    const idle = !this.ghostPoint?.dragging && !this.springing;
    this.ghostImage.setVisible(show);
    this.ghostRange.clear();
    this.checkRoot.setVisible(show && idle);
    this.cancelRoot.setVisible(show && idle);
    if (!show || !this.ghostPoint) {
      this.drawGlow(null);
      return;
    }
    const carried = moving ? this.world.towers.find((entry) => entry.uid === this.movingUid) : undefined;
    const def = this.world.towersById.get(carried?.towerId ?? this.pickedId ?? '');
    if (!def) return;
    const ok = moving ? this.moveSpotOk() : this.spotOk();
    this.drawGlow(def, carried?.uid);
    const range = carried?.attack.range ?? def.baseAttack.range;
    this.ghostImage.setTexture(friendFrame(def.id, 'base', 'idle', 0));
    this.ghostImage.setPosition(this.ghostPoint.x, this.ghostPoint.y);
    this.ghostImage.setDisplaySize(128, 128);
    this.ghostImage.setAlpha(0.75);
    this.ghostImage.setTint(ok ? 0xffffff : 0xff8a80);
    const blind = this.registry.get('colorBlindRange') === true;
    this.ghostRange.lineStyle(6, ok ? (blind ? 0x00bcd4 : 0x2e7d32) : (blind ? 0xff9800 : 0xc62828), 0.9);
    this.ghostRange.strokeCircle(this.ghostPoint.x, this.ghostPoint.y, range);
    const left = this.ghostPoint.x + 80 > 1240;
    const m = this.markSize;
    const x = left ? this.ghostPoint.x - 80 - m * 2 : this.ghostPoint.x + 80;
    const y = Phaser.Math.Clamp(this.ghostPoint.y - m / 2, 110, 1190 - m);
    this.checkRoot.setPosition(x, y);
    this.cancelRoot.setPosition(x + m + 8, y);
    this.checkRoot.setAlpha(ok ? 1 : 0.35);
  }

  private stepShake(dt: number): void {
    for (const card of this.cards) {
      if (card.shake <= 0) {
        card.root.x = card.baseX;
        continue;
      }
      card.shake = Math.max(0, card.shake - dt);
      card.root.x = card.baseX + Math.sin(card.shake * 50) * 10;
    }
    if (this.heartShake > 0) {
      this.heartShake = Math.max(0, this.heartShake - dt);
      this.heartsRoot.x = HEARTS_BOX.x + Math.sin(this.heartShake * 60) * 8;
    } else {
      this.heartsRoot.x = HEARTS_BOX.x;
    }
  }

  /** Dots on every open spot for this friend, so the player can see where it may go. Redrawn only when the picture would change. */
  private drawGlow(def: { id: string } | null, ignoreUid?: number): void {
    const tower = def ? this.world.towersById.get(def.id) : undefined;
    const key = tower ? `${tower.id}|${this.world.towers.length}|${ignoreUid ?? 0}|${this.world.map.id}` : '';
    if (key === this.glowKey) return;
    this.glowKey = key;
    this.glow.clear();
    if (!tower) return;
    const area = this.world.map.playArea;
    const step = placementData.glowStep;
    this.glow.fillStyle(0x66e06a, 0.45);
    for (let y = area.y + step / 2; y < area.y + area.height; y += step) {
      for (let x = area.x + step / 2; x < area.x + area.width; x += step) {
        if (canPlace(this.world, tower, x, y, ignoreUid)) this.glow.fillCircle(x, y, step * 0.26);
      }
    }
  }

  private drawPowerups(): void {
    const s = this.lay.left.s;
    const at = (local: { x: number; y: number }): { x: number; y: number } => ({ x: this.lay.left.x + local.x * s, y: this.lay.left.y + local.y * s });
    this.powerBar = new PowerupBar(
      this,
      this.lay,
      powerupsData.items,
      () => this.onBackpack(),
      (id) => this.usePowerup(id),
      powerupsData.fx.previewPulseHz,
      () => this.cancelPowerup(),
    );
    const first = this.lay.powerups[0]!;
    this.fx = new PowerupFx(this, powerupsData, {
      seed: at(this.seedLocal),
      heart: at({ x: this.heartLocal.x, y: this.heartLocal.y }),
      chip: { x: first.x + first.w / 2, y: first.y + first.h / 2 },
      snail: { x: this.lay.stripLeft - 90, y: this.ctx.view.top + 170 },
      scale: s,
      bounceSeeds: () => this.bump([this.seedIcon, this.seedsText]),
      bounceHearts: () => this.bump([this.heartIcon, this.heartsText]),
    });
    this.useCheck = this.powerMark(true);
    this.useCancel = this.powerMark(false);
    this.useCheck.setVisible(false);
    this.useCancel.setVisible(false);
    this.powerBar.setPreview(this.previewId);
  }

  /** The check and X for a power-up: the same buttons, same size, as the ones for placing a friend. */
  private powerMark(check: boolean): Phaser.GameObjects.Container {
    const button = roundButton(this, this.markSize / 2, this.markSize / 2, this.markSize, check ? 'check' : 'cross', () => {
      if (check) this.confirmPowerup();
      else this.cancelPowerup();
    });
    const root = button.root.setDepth(22);
    root.setSize(this.markSize, this.markSize);
    return root;
  }

  /** A quick grow-and-settle on a counter, so the eye goes to it. */
  private bump(targets: (Phaser.GameObjects.Image | Phaser.GameObjects.Text)[]): void {
    for (const target of targets) {
      const sx = target.scaleX;
      const sy = target.scaleY;
      this.tweens.add({ targets: target, scaleX: sx * 1.45, scaleY: sy * 1.45, duration: 150, yoyo: true, repeat: 1, onComplete: () => target.setScale(sx, sy) });
    }
  }

  /** Tap the backpack: open or close the row. While a power-up is previewed, tapping it cancels. */
  private onBackpack(): void {
    if (this.blocked()) return;
    const bar = this.powerBar;
    if (!bar) return;
    if (this.previewId) {
      this.cancelPowerup();
      return;
    }
    if (!bar.isOpen()) this.clearPick();
    bar.setOpen(!bar.isOpen());
  }

  /** Stop previewing: the pictures go back to normal and nothing is used. */
  private cancelPowerup(): void {
    if (this.previewId !== null) log('powerup', 'preview closed', { id: this.previewId });
    this.previewId = null;
    this.acornFriend = null;
    this.powerBar?.setPreview(null);
    if (this.previewResume !== null) {
      if (this.world.phase === 'running') this.world.dispatch({ type: 'setSpeed', speed: this.previewResume });
      this.previewResume = null;
    }
  }

  /**
   * Tap a power-up picture. One that cannot be used now shakes and greys (nothing is spent, no preview).
   * Otherwise it is only previewed: its name is spoken, the picture grows, and the board shows what it will touch.
   * The check mark uses it; the X, the picture again, or an empty tap cancels.
   */
  private usePowerup(id: string): void {
    if (this.blocked()) return;
    const item = powerupsData.items.find((entry) => entry.id === id);
    if (!item) return;
    if (powerupRefusal(this.world, id)) {
      log('powerup', 'refused (not now)', { id, reason: powerupRefusal(this.world, id) });
      speak(powerupsData.notNowSay);
      this.powerBar?.shake(id);
      const icon = this.powerBar?.iconOf(id);
      if (icon && this.fx) this.fx.refuseGrey(icon);
      return;
    }
    log('powerup', 'preview', { id });
    this.clearPick();
    this.registry.set('rangeUid', 0);
    this.previewId = id;
    this.previewDownAt = this.input.activePointer.downTime;
    this.acornFriend = null;
    this.powerBar?.setPreview(id);
    // Hold the game still while he decides, so nothing moves out of the preview.
    if (this.previewResume === null && this.world.phase === 'running' && this.world.speed > 0) {
      this.previewResume = this.world.speed;
      this.world.dispatch({ type: 'setSpeed', speed: 0 });
    }
    speak(item.say);
  }

  /** While previewing: the Golden Acorn takes a tap on a friend; any other tap on the board cancels. */
  private tapDuringPreview(x: number, y: number): void {
    const id = this.previewId;
    const item = powerupsData.items.find((entry) => entry.id === id);
    if (!id || !item) return;
    if (item.effect !== 'maxFriend') {
      this.cancelPowerup();
      return;
    }
    const tower = this.towerAt(x, y);
    if (!tower) {
      this.cancelPowerup();
      return;
    }
    const can = this.world.towers.find((entry) => entry.uid === tower.uid)?.tiers.some((tier) => tier < 3);
    if (!can) {
      speak(powerupsData.notNowSay);
      return;
    }
    this.acornFriend = tower.uid;
  }

  /** The check mark: spend it, then show the big effect. */
  private confirmPowerup(): void {
    const id = this.previewId;
    const item = powerupsData.items.find((entry) => entry.id === id);
    if (!id || !item) return;
    if (item.effect === 'maxFriend' && this.acornFriend === null) return;
    const friend = this.acornFriend ?? undefined;
    const result = this.world.dispatch({ type: 'usePowerup', powerupId: id, towerUid: friend });
    log('powerup', result.ok ? 'used' : 'use failed', { id, friend, result });
    this.cancelPowerup();
    if (!result.ok) {
      speak(powerupsData.notNowSay);
      return;
    }
    this.fx?.playUse(id, this.ctx.view, this.world);
    if (friend !== undefined) this.registry.set('rangeUid', friend);
  }

  /** Every frame: draw what the previewed item will touch, the snail countdown, and the check and X. */
  private refreshPowerPreview(): void {
    const id = this.previewId;
    // Something changed (the last gloop popped, hearts filled): the preview has nothing left to do.
    if (id && powerupRefusal(this.world, id)) this.cancelPowerup();
    if (this.acornFriend !== null && !this.world.towers.some((entry) => entry.uid === this.acornFriend)) this.acornFriend = null;
    this.fx?.drawPreview(this.world, this.previewId, this.acornFriend);
    this.fx?.drawSnail(this.world);
    const showing = this.previewId !== null;
    const acorn = powerupsData.items.find((entry) => entry.id === this.previewId)?.effect === 'maxFriend';
    const m = this.markSize;
    const slots = this.lay.powerups;
    const y = slots[0]!.y + (slots[0]!.h - m) / 2;
    const friend = this.acornFriend === null ? undefined : this.world.towers.find((entry) => entry.uid === this.acornFriend);
    this.useCheck.setVisible(showing && (!acorn || friend !== undefined));
    this.useCancel.setVisible(showing);
    if (friend) {
      // Like placing a friend: the check and X sit beside the chosen friend.
      const left = friend.x + 80 > 1240;
      const x = left ? friend.x - 80 - m * 2 : friend.x + 80;
      const cy = Phaser.Math.Clamp(friend.y - m / 2, 110, 1190 - m);
      this.useCheck.setPosition(x, cy);
      this.useCancel.setPosition(x + m + 8, cy);
    } else {
      this.useCheck.setPosition(slots[1]!.x, y);
      this.useCancel.setPosition(acorn ? slots[1]!.x : slots[2]!.x, y);
    }
  }

  private applyButtonSize(): void {
    const settings = this.registry.get('settings') as Settings | undefined;
    const scale = settings?.bigButtons === false ? 0.8 : 1;
    this.playRoot.setScale(scale);
    this.pauseRoot.setScale(scale);
  }

  private playSounds(): void {
    let pops = 0;
    for (const event of this.world.events) {
      if (event.type === 'enemyPopped') {
        pops += 1;
        if (pops <= 3) audioBus.play('pop');
      } else if (event.type === 'towerFired') {
        const tower = this.world.towers.find((entry) => entry.uid === event.towerUid);
        const sound = tower ? throwSound(tower.towerId) : null;
        if (sound) audioBus.play(sound);
      } else if (event.type === 'towerSold') audioBus.play('sell');
      else if (event.type === 'bossMove') audioBus.play(event.move === 'phase' ? 'boss' : 'bossMove');
      else if (event.type === 'enemyLeaked') audioBus.play('leak');
      else if (event.type === 'towerPlaced' || event.type === 'towerMoved') audioBus.play('place');
      else if (event.type === 'towerUpgraded') audioBus.play('upgrade');
      else if (event.type === 'powerupUsed') audioBus.play('powerup');
      else if (event.type === 'powerupEarned') {
        audioBus.play('powerup');
        const pack = this.lay.backpack;
        const to = { x: pack.x + pack.w / 2, y: pack.y + pack.h / 2 };
        this.fx?.playEarned(event.powerupId, { x: event.x, y: event.y }, to, () => {
          audioBus.play('tap');
          this.powerBar?.bounceBackpack();
        });
      }
      else if (event.type === 'roundStarted') audioBus.play('roundStart');
      else if (event.type === 'bossSpawned') {
        audioBus.play('drum');
        this.announceBoss(event.enemyId);
      }
      else if (event.type === 'victory') {
        audioBus.play('win');
        audioBus.setTrack('menu', 3);
      } else if (event.type === 'defeat') {
        audioBus.play('lose');
        audioBus.setTrack('menu', 3);
      }
    }
  }

  private floatPops(): void {
    let floats = 0;
    for (const event of this.world.events) {
      if (event.type !== 'enemyPopped') continue;
      if (++floats > 40) break; // a Leaf Storm pops everything at once

      const label = this.add.text(event.x, event.y, `+${event.seeds}`, woodText(34)).setOrigin(0.5).setDepth(20);
      this.tweens.add({
        targets: label,
        y: event.y - 50,
        alpha: 0,
        duration: 600,
        onComplete: () => label.destroy(),
      });
    }
  }

  private spotOk(): boolean {
    if (!this.pickedId || !this.ghostPoint) return false;
    const tower = this.world.towersById.get(this.pickedId);
    if (!tower) return false;
    if (this.world.seeds < priceOf(tower.cost, this.world)) return false;
    return canPlace(this.world, tower, this.ghostPoint.x, this.ghostPoint.y);
  }

  private priceOf(id: string): number {
    const tower = this.world.towersById.get(id);
    return tower ? priceOf(tower.cost, this.world) : 0;
  }

  private towerAt(x: number, y: number): { uid: number } | undefined {
    return towerAtPoint(this.world.towers, x, y);
  }

  private overMark(x: number, y: number): boolean {
    return (
      this.inside(this.checkRoot, x, y) ||
      this.inside(this.cancelRoot, x, y) ||
      (this.useCheck.visible && this.inside(this.useCheck, x, y)) ||
      (this.useCancel.visible && this.inside(this.useCancel, x, y))
    );
  }

  private inside(root: Phaser.GameObjects.Container, x: number, y: number): boolean {
    return x >= root.x && x <= root.x + this.markSize && y >= root.y && y <= root.y + this.markSize;
  }
}
