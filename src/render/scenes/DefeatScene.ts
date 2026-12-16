import Phaser from 'phaser';
import { goTitle, releasePlayInput, startRun } from '../flow';
import { contentOf, labeledHeight, labeledRound, slice, woodText } from '../ui/menu';
import { cellCenters, opticalY, stackTops } from '../ui/place';
import type { World } from '../../sim/world';

/** Oh no. Try the same round, start over, or go home. */
export class DefeatScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Defeat', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    const dim = this.add.rectangle(800, 600, 1600, 1200, 0x143018, 0.45);
    dim.setInteractive({ useHandCursor: false });
    // Wood board; title, big button and the row of two are stacked with equal space, centered on the middle line.
    const board = { x: 360, y: 150, w: 880, h: 880 };
    const inner = contentOf('board', board.w, board.h);
    const midX = board.x + board.w / 2;
    slice(this, 'board', board.x, board.y, board.w, board.h);
    const big = 240;
    const small = 170;
    const [titleTop, bigTop, rowTop] = stackTops(
      board.y + inner.y,
      inner.h,
      [110, labeledHeight(big), labeledHeight(small)],
      40,
    );
    this.add.text(midX, titleTop! + 55 + opticalY(92), 'Oh no!', woodText(92)).setOrigin(0.5);
    labeledRound(this, midX, bigTop!, big, 'play', 'Try again', () => this.tryAgain(), false);
    const [startX, homeX] = cellCenters(2, midX - 360, 720);
    labeledRound(this, startX!, rowTop!, small, 'restart', 'Start over', () => this.startOver(), false);
    labeledRound(this, homeX!, rowTop!, small, 'home', 'Home', () => goTitle(this), false);
    this.events.once('shutdown', () => releasePlayInput(this));
  }

  private tryAgain(): void {
    const world = this.registry.get('world') as World | undefined;
    world?.tryRoundAgain();
    if (this.scene.isActive('Hud')) this.scene.get('Hud').input.enabled = true;
    this.scene.stop();
  }

  private startOver(): void {
    const world = this.registry.get('world') as World | undefined;
    startRun(this, {
      mapId: world?.map.id ?? 'meadow',
      difficultyId: world?.difficultyId ?? 'easy',
      autosave: null,
    });
  }
}
