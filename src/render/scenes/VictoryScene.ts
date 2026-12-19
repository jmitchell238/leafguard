import Phaser from 'phaser';
import { log } from '../../platform/log';
import { audioBus } from '../../audio/audio';
import { powerupKey } from '../ui/icons';
import { bindView, overlayZoom, zoomedView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';
import { goTitle, startRun } from '../flow';
import { contentOf, labeledHeight, labeledRound, slice, woodText } from '../ui/menu';
import { cellCenters, opticalY, stackTops } from '../ui/place';
import { loadGameData } from '../../data/load';
import { STICKER_STRIP, stickerRow, victoryButtons, victoryStack } from '../ui/victoryLayout';
import type { StickerDef } from '../../data/stickers';
import { stickerDefsFor } from '../../save/dailySticker';
import type { SaveData } from '../../save/types';
import { drawSticker } from '../ui/sticker';
import { nextMapId } from '../../save/migrate';
import { starsForWin } from '../../sim/stars';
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
    const board = { x: 250, y: 80, w: 1100, h: 960 };
    const inner = contentOf('board', board.w, board.h);
    const midX = board.x + board.w / 2;
    slice(this, 'board', board.x, board.y, board.w, board.h);
    const card = { w: 960, h: 250 };
    // Next is the big main button; Again and Home are small, so a quick tap lands on Next.
    const buttons = 260;
    // Stickers earned in this win get a small strip between the stars and the buttons.
    const defs = stickerDefsFor((this.registry.get('save') as SaveData | undefined)?.stickers ?? {});
    const newStickers = ((this.registry.get('newStickers') as string[] | undefined) ?? [])
      .map((id) => defs.find((def) => def.id === id))
      .filter((def): def is StickerDef => def !== undefined);
    const stack = victoryStack(newStickers.length > 0, 110, card.h, labeledHeight(buttons));
    const tops = stackTops(board.y + inner.y, inner.h, stack.heights, stack.gap);
    const titleTop = tops[0];
    const cardTop = tops[1];
    const stripTop = newStickers.length > 0 ? tops[2] : undefined;
    const rowTop = tops[tops.length - 1];
    this.add.text(midX, titleTop! + 55 + opticalY(92), 'Hooray!', woodText(92)).setOrigin(0.5);
    const cardX = midX - card.w / 2;
    slice(this, 'parchment', cardX, cardTop!, card.w, card.h);

    const world = this.registry.get('world') as World | undefined;
    // This win's stars, from the hearts left (not the best ever).
    const earned = world ? starsForWin(world.hearts, world.startHearts) : 0;
    const area = contentOf('parchment', card.w, card.h);
    const fit = 170 / 147;
    const starY = cardTop! + area.y + area.h / 2;
    // Stars take the left of the card; any earned power-ups open in a gift box on its right.
    const won = (this.registry.get('earned') as string[] | undefined) ?? [];
    // No gift: the stars use the whole card, so nothing sits off-center.
    const giftW = won.length > 0 ? 300 : 0;
    cellCenters(3, cardX + area.x, area.w - giftW).forEach((x, n) => {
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

    this.showEarned(won, cardX + area.x + area.w - giftW / 2, starY);
    if (stripTop !== undefined) this.showStickers(newStickers, midX, stripTop + STICKER_STRIP / 2, card.w);

    // A map with another map after it offers Next too; the last map has only Again and Home.
    const next = world ? nextMapId(loadGameData(), world.map.id) : undefined;
    // Small buttons sit low in the row, level with the big one's bottom.
    const specs = victoryButtons(next !== undefined);
    for (const spec of specs) {
      const top = spec.align === 'row' ? rowTop! : rowTop! + labeledHeight(buttons) - labeledHeight(spec.diameter);
      const onPress = spec.id === 'home' ? () => { log('tap', 'Victory > Home'); goTitle(this); } : spec.id === 'next' ? () => this.goNext(next!) : () => this.again();
      const icon = spec.id === 'home' ? 'home' : spec.id === 'next' ? 'arrowRight' : 'play';
      const label = spec.id === 'home' ? 'Home' : spec.id === 'next' ? 'Next' : 'Again';
      const made = labeledRound(this, midX + spec.dx, top, spec.diameter, icon, label, onPress, false);
      // A gentle bounce says "this one".
      if (spec.id === 'next') {
        this.tweens.add({ targets: made.root, scale: 1.08, delay: 1200, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    }
  }

  /** A gift box beside the board pops open and the earned pictures rise out and grow. Nothing earned: nothing shown. */
  private showEarned(won: readonly string[], x: number, y: number): void {
    if (won.length === 0) return;
    const box = this.add.image(x, y, powerupKey('gift')).setDisplaySize(10, 10).setDepth(5);
    this.tweens.add({ targets: box, displayWidth: 190, displayHeight: 190, delay: 1500, duration: 350, ease: 'Back.easeOut' });
    this.time.delayedCall(2000, () => {
      audioBus.play('powerup');
      // The box bursts and the earned pictures take its place, side by side, inside the card.
      this.tweens.add({ targets: box, displayWidth: 240, displayHeight: 240, alpha: 0, duration: 260 });
      const size = won.length > 1 ? 120 : 160;
      const gap = 10;
      const start = x - ((won.length - 1) * (size + gap)) / 2;
      won.forEach((id, n) => {
        const px = start + n * (size + gap);
        const pic = this.add.image(x, y, powerupKey(id)).setDisplaySize(20, 20).setDepth(6);
        this.tweens.add({ targets: pic, x: px, displayWidth: size, displayHeight: size, delay: 150 + n * 200, duration: 500, ease: 'Back.easeOut' });
        this.tweens.add({ targets: pic, y: y - 10, delay: 700 + n * 200, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      });
    });
  }

  /** New stickers pop onto the strip one after another, with a peel sound. */
  private showStickers(defs: readonly StickerDef[], cx: number, y: number, width: number): void {
    const row = stickerRow(defs.length, cx, width - 80);
    defs.forEach((def, n) => {
      const sticker = drawSticker(this, row.xs[n]!, y, def, row.size, true).setScale(0.1).setAlpha(0).setDepth(7);
      this.time.delayedCall(1700 + n * 300, () => {
        audioBus.play('peel');
        this.tweens.add({ targets: sticker, alpha: 1, scale: 1, duration: 380, ease: 'Back.easeOut' });
      });
    });
  }

  private goNext(mapId: string): void {
    log('tap', 'Victory > Next', { to: mapId });
    const world = this.registry.get('world') as World | undefined;
    startRun(this, { mapId, difficultyId: world?.difficultyId ?? 'easy', autosave: null });
  }

  private again(): void {
    log('tap', 'Victory > Again');
    const world = this.registry.get('world') as World | undefined;
    startRun(this, {
      mapId: world?.map.id ?? 'meadow',
      difficultyId: world?.difficultyId ?? 'easy',
      autosave: null,
    });
  }
}
