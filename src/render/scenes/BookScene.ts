import Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { speak } from '../../audio/speech';
import { STICKER_PAGES, type StickerDef, type StickerPage } from '../../data/stickers';
import { stickerDefsFor } from '../../save/dailySticker';
import { countEarned } from '../../save/stickers';
import type { SaveData } from '../../save/types';
import { bossFrame, friendFrame, gloopFrame } from '../art';
import { bookPages, firstPageOf, gridCells, stickerSize, swipeDirection, turned } from '../ui/bookLayout';
import { drawStar, pictureSign, roundButton, slice, woodText } from '../ui/menu';
import { powerupKey } from '../ui/icons';
import { ensureDailyBadge } from '../ui/dailyBadge';
import { drawSticker, stickerKey } from '../ui/sticker';
import { HINT_MS, hintFor, hintLayout } from '../ui/stickerHint';
import { bindView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';

/** The picture on each page's tab. Pictures only: a gloop, a crown, a map, a paw, the backpack, a star. */
const TAB_ART: Record<StickerPage, string> = {
  gloops: gloopFrame('berry', 'idle', 0),
  bosses: bossFrame('big_berry'),
  maps: 'ui/map_meadow',
  friends: friendFrame('acorn_squirrel', 'base', 'idle', 0),
  items: powerupKey('backpack'),
  special: 'ui/star_on',
};

const COVER = { x: 190, y: 230, w: 1220, h: 790 };
const PAGE = { x: 235, y: 275, w: 1130, h: 700 };
const TAB = { w: 150, h: 120, y: 130, gap: 14 };

/** The sticker book: tabs on top, a page of stickers, big arrows to turn it, a counter and Back. */
export class BookScene extends Phaser.Scene {
  private defs: StickerDef[] = [];
  private pages = bookPages([]);
  private index = 0;
  private pageRoot: Phaser.GameObjects.Container | null = null;
  private tabs: { tab: StickerPage; plate: Phaser.GameObjects.NineSlice; art: Phaser.GameObjects.Image }[] = [];
  private down: { x: number; y: number } | null = null;
  private hint: Phaser.GameObjects.Container | null = null;
  private hintTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('Book');
  }

  create(): void {
    audioBus.setTrack('menu');
    this.cameras.main.setBackgroundColor('#f3d7a4');
    this.index = 0;
    bindView(this, { rebuild: (ctx) => this.build(ctx) });
  }

  private build(ctx: ViewContext): void {
    const { view } = ctx;
    this.tabs = [];
    this.pageRoot = null;
    this.hint = null;
    this.hintTimer = null;
    // The special page lists every surprise sticker earned so far (newest first), so the pages are made from this player's book.
    this.defs = stickerDefsFor((this.registry.get('save') as SaveData | undefined)?.stickers ?? {});
    this.pages = bookPages(this.defs);
    this.index = Math.min(this.index, this.pages.length - 1);
    this.add.rectangle((view.left + view.right) / 2, (view.top + view.bottom) / 2, view.width + 8, view.height + 8, 0x7a4a24);
    slice(this, 'board', COVER.x, COVER.y, COVER.w, COVER.h);
    slice(this, 'parchment', PAGE.x, PAGE.y, PAGE.w, PAGE.h);

    // Tabs across the top, one picture each.
    const total = STICKER_PAGES.length * TAB.w + (STICKER_PAGES.length - 1) * TAB.gap;
    STICKER_PAGES.forEach((tab, n) => {
      const x = 800 - total / 2 + TAB.w / 2 + n * (TAB.w + TAB.gap);
      const plate = slice(this, 'plank', x - TAB.w / 2, TAB.y - TAB.h / 2, TAB.w, TAB.h);
      const key = this.textures.exists(TAB_ART[tab]) ? TAB_ART[tab] : 'ui/star_on';
      const frame = this.textures.getFrame(key);
      const fit = 84 / Math.max(frame.width, frame.height);
      const art = this.add.image(x, TAB.y - 2, key).setDisplaySize(frame.width * fit, frame.height * fit);
      if (tab === 'bosses') this.drawCrown(x, TAB.y - 2, 84, art);
      const hit = this.add.rectangle(x, TAB.y, TAB.w, TAB.h, 0xffffff, 0.001);
      hit.setInteractive({ useHandCursor: false });
      hit.on('pointerdown', () => {
        audioBus.play('tap');
        this.show(firstPageOf(this.pages, tab));
      });
      this.tabs.push({ tab, plate, art });
    });

    // Big arrows to turn the page.
    const left = roundButton(this, view.left + 100, 620, 150, 'arrowLeft', () => this.turn(-1));
    const right = roundButton(this, view.right - 100, 620, 150, 'arrowRight', () => this.turn(1));
    left.root.setDepth(5);
    right.root.setDepth(5);

    // Counter: a sticker picture and "12/52".
    const counts = countEarned((this.registry.get('save') as SaveData | undefined)?.stickers ?? {});
    const cx = 1230;
    const cy = 1110;
    this.add.rectangle(cx, cy, 380, 100, 0x5d3a1a, 0.85).setStrokeStyle(4, 0xffd24a);
    const icon = this.add.graphics();
    icon.fillStyle(0xffffff, 1);
    icon.fillRoundedRect(cx - 165, cy - 32, 64, 64, 14);
    drawStar(icon, cx - 133, cy, 24, 0xffc928);
    this.add.text(cx - 70, cy + 2, `${counts.earned}/${counts.total}`, woodText(56)).setOrigin(0, 0.5);

    pictureSign(this, view.left + 140, 1100, 170, 'ui/btn_back', () => this.scene.start('Title'));

    // Swipe to turn: a quick drag sideways.
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.down = { x: pointer.x, y: pointer.y };
    });
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const start = this.down;
      this.down = null;
      if (!start) return;
      const dir = swipeDirection((pointer.x - start.x) / ctx.cssPerUnit, (pointer.y - start.y) / ctx.cssPerUnit);
      if (dir !== 0) this.turn(dir);
    });
    this.show(this.index, 0);
  }

  /** A small gold crown drawn on the Bosses tab, over the boss picture's corner. */
  private drawCrown(x: number, y: number, size: number, art: Phaser.GameObjects.Image): void {
    art.setDisplaySize(size * 0.8, size * 0.8).setPosition(x, y + 8);
    const pen = this.add.graphics();
    const w = size * 0.7;
    const top = y - size * 0.55;
    pen.fillStyle(0xffc928, 1);
    pen.lineStyle(3, 0x7a4a10, 1);
    pen.beginPath();
    pen.moveTo(x - w / 2, top + size * 0.32);
    pen.lineTo(x - w / 2, top);
    pen.lineTo(x - w / 4, top + size * 0.16);
    pen.lineTo(x, top - size * 0.06);
    pen.lineTo(x + w / 4, top + size * 0.16);
    pen.lineTo(x + w / 2, top);
    pen.lineTo(x + w / 2, top + size * 0.32);
    pen.closePath();
    pen.fillPath();
    pen.strokePath();
  }

  private turn(direction: -1 | 1): void {
    const next = turned(this.index, direction, this.pages.length);
    if (next === this.index) return;
    this.show(next, direction);
  }

  /** Show a page. `direction` slides it in from that side (0 = no slide). */
  private show(index: number, direction: -1 | 0 | 1 = 0): void {
    this.clearHint();
    const changed = index !== this.index || this.pageRoot === null;
    this.index = index;
    const old = this.pageRoot;
    const page = this.pages[index]!;
    const save = this.registry.get('save') as SaveData | undefined;
    const book = save?.stickers ?? {};
    const root = this.add.container(0, 0).setDepth(2);
    const defs = page.ids.map((id) => this.defs.find((def) => def.id === id)!);
    const size = stickerSize(PAGE.w - 60, PAGE.h - 60);
    const cells = gridCells(page.ids.length === 0 ? 6 : defs.length, PAGE.x + 30, PAGE.y + 30, PAGE.w - 60, PAGE.h - 60);
    if (defs.length === 0) {
      // A reserved page: empty dotted outlines wait for later stickers.
      const pen = this.add.graphics();
      pen.lineStyle(6, 0xb59a6a, 0.7);
      for (const cell of cells) pen.strokeCircle(cell.x, cell.y, size * 0.4);
      root.add(pen);
    }
    defs.forEach((def, n) => root.add(this.stickerButton(def, cells[n]!.x, cells[n]!.y, size, book[def.id] !== undefined)));
    this.tabs.forEach((tab) => {
      const on = tab.tab === page.tab;
      tab.plate.setTint(on ? 0xffffff : 0xb8a58a);
      tab.art.setAlpha(on ? 1 : 0.6);
    });
    this.pageRoot = root;
    if (old) {
      if (direction === 0 || !changed) old.destroy();
      else
        this.tweens.add({ targets: old, x: -direction * 260, alpha: 0, duration: 200, onComplete: () => old.destroy() });
    }
    if (direction !== 0) {
      root.setX(direction * 260).setAlpha(0);
      this.tweens.add({ targets: root, x: 0, alpha: 1, duration: 220, ease: 'Cubic.easeOut' });
      audioBus.play('tap');
    }
  }

  private stickerButton(def: StickerDef, x: number, y: number, size: number, earned: boolean): Phaser.GameObjects.Container {
    const holder = this.add.container(x, y);
    const sticker = drawSticker(this, 0, 0, def, size, earned);
    holder.add(sticker);
    const hit = this.add.rectangle(0, 0, size, size, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    holder.add(hit);
    hit.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.getDistance() > 24) return;
      if (!earned) {
        audioBus.play('tap');
        this.showHint(def, x, y, size);
        return;
      }
      audioBus.play('peel');
      speak(def.name);
      this.tweens.add({ targets: sticker, angle: sticker.angle + 12, duration: 80, yoyo: true, repeat: 3 });
    });
    return holder;
  }

  private clearHint(): void {
    this.hintTimer?.remove(false);
    this.hintTimer = null;
    this.hint?.destroy();
    this.hint = null;
  }

  /** Tap on a sticker not earned yet: a picture bubble (no reading) for a moment, and a short spoken line. */
  private showHint(def: StickerDef, x: number, y: number, size: number): void {
    this.clearHint();
    const hint = hintFor(def);
    const view = { left: PAGE.x, right: PAGE.x + PAGE.w, top: PAGE.y, bottom: PAGE.y + PAGE.h };
    const layout = hintLayout(hint, { x, y, size }, view);
    const root = this.add.container(layout.x, layout.y).setDepth(20);
    root.add(this.add.rectangle(0, 0, layout.w, layout.h, 0xfff6dc, 1).setStrokeStyle(6, 0x7a4a24));
    const key = ensureDailyBadge(this, def) ?? stickerKey(this.textures, def);
    for (const part of layout.parts) {
      if (part.type === 'art') {
        const frame = this.textures.getFrame(key);
        const fit = part.size / Math.max(frame.width, frame.height);
        root.add(this.add.image(part.x, part.y, key).setDisplaySize(frame.width * fit, frame.height * fit));
      } else if (part.type === 'star') {
        const pen = this.add.graphics();
        drawStar(pen, part.x, part.y, part.size / 2, 0xffc928);
        root.add(pen);
      } else {
        const pen = this.add.graphics();
        const r = part.size / 2;
        pen.fillStyle(0x3fae4a, 1);
        pen.fillTriangle(part.x, part.y - r, part.x - r, part.y + r * 0.1, part.x + r, part.y + r * 0.1);
        pen.fillRect(part.x - r * 0.35, part.y + r * 0.1, r * 0.7, r * 0.9);
        root.add(pen);
      }
    }
    this.hint = root;
    speak(hint.say);
    this.hintTimer = this.time.delayedCall(HINT_MS, () => this.clearHint());
  }
}
