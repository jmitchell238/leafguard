import Phaser from 'phaser';
import { bindView, overlayZoom, zoomedView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';
import { goTitle, startRun } from '../flow';
import { contentOf, labeledHeight, labeledRound, slice, woodText } from '../ui/menu';
import { cellCenters, opticalY, stackTops } from '../ui/place';
import { loadGameData } from '../../data/load';
import { starCount } from '../../platform/hub';
import { nextMapId } from '../../save/migrate';
import type { SaveData } from '../../save/types';
import type { World } from '../../sim/world';

/** The win screen. Stars show up one at a time. */
export class VictoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Victory', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    bindView(this, {
      zoom: (ctx) => overlayZoom(ctx, 900),
      rebuild: (ctx) => this.build(ctx),
    });
  }

  private build(ctx: ViewContext): void {
    // The dim covers the whole screen; the panel stays on the middle of the safe area.
    const seen = zoomedView(ctx.view, overlayZoom(ctx, 900));
    const dim = this.add.rectangle(800, 600, seen.width + 8, seen.height + 8, 0x143018, 0.45);
    dim.setInteractive({ useHandCursor: false });
    // Wood board; title, star card and buttons are stacked with equal space and centered on its middle line.
    const board = { x: 360, y: 110, w: 880, h: 900 };
    const inner = contentOf('board', board.w, board.h);
    const midX = board.x + board.w / 2;
    slice(this, 'board', board.x, board.y, board.w, board.h);
    const card = { w: 720, h: 250 };
    const buttons = 200;
    const [titleTop, cardTop, rowTop] = stackTops(
      board.y + inner.y,
      inner.h,
      [110, card.h, labeledHeight(buttons)],
      40,
    );
    this.add.text(midX, titleTop! + 55 + opticalY(92), 'Hooray!', woodText(92)).setOrigin(0.5);
    const cardX = midX - card.w / 2;
    slice(this, 'parchment', cardX, cardTop!, card.w, card.h);

    const world = this.registry.get('world') as World | undefined;
    const save = this.registry.get('save') as SaveData | undefined;
    const earned = starCount(world ? save?.stars[world.map.id] : undefined);
    const area = contentOf('parchment', card.w, card.h);
    const fit = 170 / 147;
    const starY = cardTop! + area.y + area.h / 2;
    cellCenters(3, cardX + area.x, area.w).forEach((x, n) => {
      this.add.image(x, starY, 'ui/star_off').setScale(fit).setAlpha(0.55);
      if (n >= earned) return;
      const star = this.add.image(x, starY, 'ui/star_on').setScale(fit * 0.2);
      this.tweens.add({ targets: star, scale: fit, delay: 400 + n * 450, duration: 350, ease: 'Back.easeOut' });
    });
    for (let n = 0; n < 12; n++) {
      const bit = this.add.circle(800, 500, 8, [0xf4c430, 0x43a047, 0xef6c00][n % 3] ?? 0xf4c430, 1);
      this.tweens.add({
        targets: bit,
        x: 500 + (n % 6) * 120,
        y: 280 + (n % 4) * 40,
        alpha: 0,
        duration: 900,
        delay: n * 40,
      });
    }

    // A map with another map after it offers Next too; the last map has only Again and Home.
    const next = world ? nextMapId(loadGameData(), world.map.id) : undefined;
    const spots = cellCenters(next ? 3 : 2, cardX + area.x, area.w);
    const [againX, homeX] = next ? [spots[0], spots[2]] : spots;
    labeledRound(this, againX!, rowTop!, buttons, 'play', 'Again', () => this.again(), false);
    if (next) labeledRound(this, spots[1]!, rowTop!, buttons, 'arrowRight', 'Next', () => this.goNext(next), false);
    labeledRound(this, homeX!, rowTop!, buttons, 'home', 'Home', () => goTitle(this), false);
  }

  private goNext(mapId: string): void {
    const world = this.registry.get('world') as World | undefined;
    startRun(this, { mapId, difficultyId: world?.difficultyId ?? 'easy', autosave: null });
  }

  private again(): void {
    const world = this.registry.get('world') as World | undefined;
    startRun(this, {
      mapId: world?.map.id ?? 'meadow',
      difficultyId: world?.difficultyId ?? 'easy',
      autosave: null,
    });
  }
}
