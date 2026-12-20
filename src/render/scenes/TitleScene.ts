import Phaser from 'phaser';
import { log } from '../../platform/log';
import { audioBus } from '../../audio/audio';
import { friendFrame } from '../art';
import { setOnTitle } from '../../platform/update';
import { drawBackdrop } from '../ui/backdrop';
import { drawStar, pictureSign, woodText } from '../ui/menu';
import { bindView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';
import { anyDebug, debugNow } from '../../save/debug';
import { nextTap } from '../../save/debugTaps';
import { goHub } from '../../platform/hub';
import type { SaveData } from '../../save/types';
import { claimGift, giftReady } from '../../save/dailyGift';
import { gameSave } from '../../save/device';
import { today } from '../../platform/today';
import { bouncingGift, openGiftOverlay } from '../ui/GiftBox';
import { speak } from '../../audio/speech';
import { SAY_HI } from '../../audio/voiceLines';
import { starTotal } from '../../save/starTotal';
import { addTitleLife } from '../ui/TitleLife';
import { backpackButton, openBackpackPeek } from '../ui/TitleBackpack';
import { BACKPACK_BUTTON, BOOK_BUTTON, SQUIRREL_HOME, decorButtonSpot, SQUIRREL_SIZE, backpackSpot, bookSpot, playerSpot, starsBadgeSpot } from '../ui/titleLayout';
import { bookButton } from '../ui/BookIcon';
import { openPlayerPicker, playerButton } from '../ui/PlayerPicker';
import { currentPlayer, defaultProfiles, type Profiles } from '../../save/profiles';
import { fitSaveToLevels } from '../../save/migrate';
import { loadGameData } from '../../data/load';
import { applySave } from '../applySave';
import { TitleDecor, decorButton } from '../ui/TitleDecor';
import { openLogOverlay } from '../ui/LogOverlay';

/** The front door: a painted meadow, wooden signs, and the parent corner. */
export class TitleScene extends Phaser.Scene {
  private holdStart = 0;
  private versionHold = 0;
  private view: ViewContext['view'] | null = null;
  private taps = { count: 0, at: 0 };
  private decor: TitleDecor | null = null;

  constructor() {
    super('Title');
  }

  create(): void {
    audioBus.setTrack('menu');
    // A new version waiting to go on is switched on here, never during a map.
    setOnTitle(true);
    log('scene', 'Title shown', { player: currentPlayer(this.profiles()).id });
    this.events.once('shutdown', () => setOnTitle(false));
    this.cameras.main.setBackgroundColor('#f3d7a4');
    bindView(this, { rebuild: (ctx) => this.build(ctx) });
  }

  private build(ctx: ViewContext): void {
    this.holdStart = 0;
    this.versionHold = 0;
    const { view } = ctx;
    this.view = view;
    this.decor?.destroy();
    const back = drawBackdrop(this, view);
    const f = back.signScale;
    const backdropCount = this.children.length;
    const decor = new TitleDecor(this, view, {
      getSave: () => this.registry.get('save') as SaveData | undefined,
      setSave: (next) => {
        this.registry.set('save', next);
        void gameSave().then((store) => store.save(next, 'decorations'));
      },
    });
    this.decor = decor;
    decor.addLayer('back');
    const backCount = this.children.length;

    // Leaves and butterflies first, so every button and sign draws in front of them.
    addTitleLife(this, view, Number(this.registry.get('effectsScale') ?? 100));
    this.drawSquirrel();
    // Leaves and the squirrel sit between the two decoration layers; buttons and signs sit above everything.
    this.raise(backCount, 4);
    decor.addLayer('front');
    const uiStart = this.children.length;

    pictureSign(this, back.signX, 500, 340 * f, 'ui/btn_play', () => {
      log('tap', 'Title > Play');
      this.scene.start('Map');
    });
    this.drawContinue(back.signX, 800, 200 * f);
    this.drawGift(view, back.signX);
    this.drawBackpack(view);
    this.drawStars(view);
    this.drawPlayer(view);
    const book = bookSpot(view);
    bookButton(this, book.x, book.y, BOOK_BUTTON, () => this.scene.start('Book'));
    const hammer = decorButtonSpot(view);
    decorButton(this, hammer.x, hammer.y, () => decor.enter());
    pictureSign(this, view.left + 140, view.bottom - 160, 180, 'ui/btn_home', () => goHub());
    pictureSign(this, view.right - 140, view.bottom - 160, 180, 'ui/btn_settings', () => this.openSettings());

    // The game version on a dark tag, left of Settings, big enough to read and tap.
    const versionX = view.right - 330;
    const versionY = view.bottom - 50;
    this.add
      .text(versionX, versionY, `v${__APP_VERSION__}`, {
        fontFamily: 'Arial, sans-serif',
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#fff8e7',
        backgroundColor: '#5d3a1acc',
        padding: { x: 18, y: 8 },
      })
      .setOrigin(0.5);
    // A wide patch around the version: five quick taps in a row open the parent's debug menu.
    const tap = this.add.rectangle(versionX, versionY, 260, 110, 0xffffff, 0.001);
    tap.setInteractive({ useHandCursor: false });
    tap.on('pointerdown', () => {
      this.versionHold = this.time.now;
      this.tapVersion();
    });
    tap.on('pointerup', () => {
      this.versionHold = 0;
    });
    tap.on('pointerout', () => {
      this.versionHold = 0;
    });
    if (anyDebug(debugNow())) {
      this.add.text(view.left + 20, view.top + 16, 'DEBUG', woodText(34, { backgroundColor: '#c62828' })).setOrigin(0, 0);
    }

    const corner = this.add.rectangle(view.right - 55, view.top + 55, 110, 110, 0xffffff, 0.001);
    corner.setInteractive({ useHandCursor: false });
    corner.on('pointerdown', () => {
      this.holdStart = this.time.now;
    });
    corner.on('pointerup', () => {
      this.holdStart = 0;
    });
    corner.on('pointerout', () => {
      this.holdStart = 0;
    });
    this.raise(uiStart, 10);
    decor.setUi(this.children.list.slice(uiStart));
  }

  /** Lift everything added since `from` that is still at a low default depth. */
  private raise(from: number, depth: number): void {
    for (const object of this.children.list.slice(from)) {
      const layered = object as Phaser.GameObjects.GameObject & { depth?: number; setDepth?: (value: number) => unknown };
      // Small depths (0..4) are a part's own stacking (e.g. a face over its ring): lift them together, keeping their order.
      if (layered.setDepth && layered.depth !== undefined && layered.depth >= 0 && layered.depth < 5) layered.setDepth(depth + layered.depth);
    }
  }

  update(): void {
    // Hold the version tag for three seconds: grown-up tools (share the log in one tap).
    if (this.versionHold !== 0 && this.view && this.time.now - this.versionHold >= 3000) {
      this.versionHold = 0;
      this.taps = { count: 0, at: 0 };
      openLogOverlay(this, this.view, () => this.scene.start('Debug'));
    }
    if (this.holdStart === 0) return;
    if (this.time.now - this.holdStart >= 2000) {
      this.holdStart = 0;
      this.input.enabled = false;
      this.scene.launch('Parent');
    }
  }

  /** The squirrel breathes and bobs; a tap makes it hop, wiggle, chatter and say Hi. */
  private drawSquirrel(): void {
    const { x, y } = SQUIRREL_HOME;
    const squirrel = this.add.image(x, y, friendFrame('acorn_squirrel', 'base', 'idle', 0)).setDisplaySize(SQUIRREL_SIZE, SQUIRREL_SIZE);
    const baseX = squirrel.scaleX;
    const baseY = squirrel.scaleY;
    const bob = this.tweens.add({ targets: squirrel, y: y - 30, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    const breathe = this.tweens.add({
      targets: squirrel,
      scaleY: baseY * 1.04,
      scaleX: baseX * 0.98,
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    const hit = this.add.rectangle(x, y - 15, SQUIRREL_SIZE, SQUIRREL_SIZE, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    let busy = false;
    hit.on('pointerdown', () => {
      if (busy) return;
      busy = true;
      bob.pause();
      breathe.pause();
      audioBus.play('chatter');
      speak(SAY_HI);
      this.tweens.add({ targets: squirrel, y: y - 140, duration: 190, yoyo: true, ease: 'Quad.easeOut' });
      this.tweens.add({
        targets: squirrel,
        angle: { from: -14, to: 14 },
        duration: 90,
        yoyo: true,
        repeat: 3,
        onComplete: () => {
          squirrel.setAngle(0).setPosition(x, y);
          squirrel.setScale(baseX, baseY);
          bob.resume();
          breathe.resume();
          busy = false;
        },
      });
    });
  }

  private drawBackpack(view: ViewContext['view']): void {
    const at = backpackSpot(view);
    backpackButton(this, at.x, at.y, BACKPACK_BUTTON, () => this.peekBackpack(view));
  }

  private peekBackpack(view: ViewContext['view']): void {
    const save = this.registry.get('save') as SaveData | undefined;
    openBackpackPeek(this, view, save?.powerups ?? {}, () => undefined);
  }

  /** A star and the total of best stars over every map. */
  private drawStars(view: ViewContext['view']): void {
    const save = this.registry.get('save') as SaveData | undefined;
    const total = starTotal(save?.best);
    const at = starsBadgeSpot(view);
    this.add.rectangle(at.x + 110, at.y, 220, 90, 0x5d3a1a, 0.8).setStrokeStyle(4, 0xffd24a);
    const pen = this.add.graphics();
    drawStar(pen, at.x + 52, at.y, 36, 0xffd24a);
    this.add.text(at.x + 100, at.y + 2, String(total), woodText(52)).setOrigin(0, 0.5);
  }

  private profiles(): Profiles {
    return (this.registry.get('profiles') as Profiles | undefined) ?? defaultProfiles();
  }

  /** The round face of whoever is playing, next to the stars. Tap it to pick another player. */
  private drawPlayer(view: ViewContext['view']): void {
    const at = playerSpot(view);
    playerButton(this, at.x, at.y, currentPlayer(this.profiles()), () => this.openPicker(view));
  }

  private openPicker(view: ViewContext['view']): void {
    openPlayerPicker(
      this,
      view,
      this.profiles(),
      (id) => void this.choosePlayer(id),
      () => void this.addPlayer(view),
      () => undefined,
    );
  }

  /** Switch to another player's save and redraw the title. */
  private async choosePlayer(id: string): Promise<void> {
    const store = await gameSave();
    log('save', 'player picked', { id });
    if (store.profiles().current !== id) {
      const save = fitSaveToLevels(await store.switchTo(id), loadGameData());
      applySave(this.registry, save);
    }
    this.registry.set('profiles', store.profiles());
    this.scene.restart();
  }

  /** Add a player (up to 4), then show the picker again with the new face. */
  private async addPlayer(view: ViewContext['view']): Promise<void> {
    const store = await gameSave();
    this.registry.set('profiles', await store.addPlayer());
    this.openPicker(view);
  }

  private tapVersion(): void {
    this.taps = nextTap(this.taps, this.time.now);
    if (this.taps.count < 5) return;
    this.taps = { count: 0, at: 0 };
    this.scene.start('Debug');
  }

  /** The daily present, above PLAY (Home, Settings, the version tag and the parent corner are all elsewhere). */
  private drawGift(view: ViewContext['view'], x: number): void {
    const save = this.registry.get('save') as SaveData | undefined;
    if (!save || !giftReady(save.gift, today())) return;
    const y = view.top + 185;
    bouncingGift(this, x, y, 200, () => this.claim(view, x, y));
  }

  private claim(view: ViewContext['view'], x: number, y: number): void {
    const save = this.registry.get('save') as SaveData | undefined;
    if (!save) return;
    const claim = claimGift(save.gift, today(), save.powerups, currentPlayer(this.profiles()).id);
    if (!claim) return;
    const next: SaveData = { ...save, gift: claim.state, powerups: claim.backpack };
    this.registry.set('save', next);
    void gameSave().then((store) => store.save(next, 'daily gift'));
    openGiftOverlay(this, view, claim, x, y, () => this.scene.restart());
  }

  private drawContinue(x: number, y: number, height: number): void {
    const save = this.registry.get('save') as SaveData | undefined;
    if (!save?.autosave) return;
    pictureSign(this, x, y, height, 'ui/btn_continue', () => {
      const latest = this.registry.get('save') as SaveData | undefined;
      const autosave = latest?.autosave;
      if (!autosave) return;
      log('tap', 'Title > Continue', { map: autosave.mapId, round: autosave.round });
      this.registry.set('run', {
        mapId: autosave.mapId,
        difficultyId: autosave.difficultyId,
        autosave,
      });
      this.scene.start('Game');
    });
  }

  private openSettings(): void {
    if (this.scene.isActive('Settings')) return;
    log('tap', 'Title > Settings');
    this.input.enabled = false;
    this.scene.launch('Settings');
  }
}
