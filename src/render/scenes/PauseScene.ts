import Phaser from 'phaser';
import { log } from '../../platform/log';
import { bindView, overlayZoom, zoomedView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';
import { goTitle, releasePlayInput, startRun } from '../flow';
import { contentOf, labeledHeight, labeledRound, roundButton, slice, woodText } from '../ui/menu';
import { cellCenters, opticalY, stackTops } from '../ui/place';
import type { RunRequest } from '../flow';
import type { World } from '../../sim/world';

/** Resume, start over, settings, or home. The meadow stays frozen. */
export class PauseScene extends Phaser.Scene {
  private asking: 'restart' | 'home' | null = null;
  private askRoot: Phaser.GameObjects.Container | null = null;
  private cardMidY = 600;

  constructor() {
    super({ key: 'Pause', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    this.events.once('shutdown', () => releasePlayInput(this));
    bindView(this, {
      zoom: (ctx) => overlayZoom(ctx, 820),
      rebuild: (ctx) => this.build(ctx),
    });
  }

  private build(ctx: ViewContext): void {
    // The dim covers the whole screen; the panel stays on the middle of the safe area.
    const seen = zoomedView(ctx.view, overlayZoom(ctx, 820));
    this.asking = null;
    this.askRoot = null;
    const dim = this.add.rectangle(800, 600, seen.width + 8, seen.height + 8, 0x143018, 0.45);
    dim.setInteractive({ useHandCursor: false });

    // Wood board, a parchment card inside it, and everything centered on the board's middle line.
    // The board hugs its content and sits in the middle of the screen; the confirm card covers the buttons.
    const board = { x: 400, y: 190, w: 800, h: 820 };
    const inner = contentOf('board', board.w, board.h);
    const midX = board.x + board.w / 2;
    slice(this, 'board', board.x, board.y, board.w, board.h);
    const card = { x: 440, y: board.y + 170, w: 720, h: 590 };
    this.cardMidY = card.y + card.h / 2;
    slice(this, 'parchment', card.x, card.y, card.w, card.h);
    const title = (board.y + inner.y + card.y) / 2;
    this.add.text(midX, title + opticalY(76), 'Paused', woodText(76)).setOrigin(0.5);

    const area = contentOf('parchment', card.w, card.h);
    const big = 230;
    const small = 150;
    const [bigTop, rowTop] = stackTops(card.y + area.y, area.h, [labeledHeight(big), labeledHeight(small)], 36);
    labeledRound(this, midX, bigTop!, big, 'play', 'Resume', () => this.resume());
    const xs = cellCenters(3, card.x + area.x, area.w);
    labeledRound(this, xs[0]!, rowTop!, small, 'restart', 'Again', () => this.ask('restart'));
    labeledRound(this, xs[1]!, rowTop!, small, 'gear', 'Settings', () => this.openSettings());
    labeledRound(this, xs[2]!, rowTop!, small, 'home', 'Home', () => this.ask('home'));

  }

  private resume(): void {
    log('tap', 'Pause > Resume');
    const world = this.registry.get('world') as World | undefined;
    const pausedRound = this.registry.get('pausedRound') === true;
    const speed = this.registry.get('resumeSpeed') === 3 ? 3 : 1;
    if (world && pausedRound) world.dispatch({ type: 'setSpeed', speed });
    if (this.scene.isActive('Hud')) this.scene.get('Hud').input.enabled = true;
    this.scene.stop();
  }

  private openSettings(): void {
    if (this.scene.isActive('Settings')) return;
    log('tap', 'Pause > Settings');
    this.scene.launch('Settings');
  }

  private ask(kind: 'restart' | 'home'): void {
    if (this.asking) return;
    log('tap', `Pause > ${kind === 'home' ? 'Home' : 'Again'} (asking to confirm)`);
    this.asking = kind;
    // A parchment card centered over the buttons; the two answers sit in equal halves.
    const w = 520;
    const h = 190;
    const plate = slice(this, 'parchment', 0, 0, w, h);
    const area = contentOf('parchment', w, h);
    const shade = this.add.rectangle(w / 2, h / 2, 760, 640, 0x143018, 0.35);
    shade.setInteractive({ useHandCursor: false }); // eats taps so the buttons under it stay quiet
    const root = this.add.container(800 - w / 2, this.cardMidY - h / 2, [shade, plate]).setDepth(5);
    const [yesX, noX] = cellCenters(2, area.x, area.w);
    const y = area.y + area.h / 2;
    const yes = roundButton(this, yesX!, y, 130, 'check', () => this.answer(true));
    const no = roundButton(this, noX!, y, 130, 'cross', () => this.answer(false));
    root.add([yes.root, no.root]);
    this.askRoot = root;
  }

  private answer(yes: boolean): void {
    const kind = this.asking;
    this.asking = null;
    this.askRoot?.destroy();
    this.askRoot = null;
    log('tap', `Pause confirm ${kind ?? '?'}: ${yes ? 'yes' : 'no'}`);
    if (!yes || !kind) return;
    if (kind === 'home') {
      goTitle(this);
      return;
    }
    const world = this.registry.get('world') as World | undefined;
    const run: RunRequest = {
      mapId: world?.map.id ?? 'meadow',
      difficultyId: world?.difficultyId ?? 'easy',
      autosave: null,
    };
    startRun(this, run);
  }
}
