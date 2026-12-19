import Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { speak } from '../../audio/speech';
import { decorationsData, type DecorDef } from '../../data/decorations';
import { buy, canBuy, clampSpot, isPlaced, owns, place, placedIn, putAway, wallet } from '../../save/decor';
import type { SaveData } from '../../save/types';
import type { ViewRect } from '../view/viewport';
import { DECOR_BASE, decorPicture, sparkle } from './DecorArt';
import { drawStar, inkText, slice, woodText } from './menu';
import {
  CHECK_BUTTON,
  DECOR_BUTTON,
  SHELF_SLOT,
  checkSpot,
  clampShelfScroll,
  decorOffset,
  overShelf,
  shelfRect,
  shelfSlots,
  walletBadgeSpot,
} from './titleLayout';

const DEPTH_BACK = 2;
const DEPTH_FRONT = 6;
const DEPTH_SHELF = 20;
const DEPTH_HELD = 30;
/** A press that moves less than this (world units) is a tap, not a scroll. */
const TAP_SLOP = 24;

/** What the decorations need from the scene: the current player's save, and a way to keep a changed one. */
export interface DecorHost {
  getSave(): SaveData | undefined;
  setSave(next: SaveData): void;
}

interface Placed {
  def: DecorDef;
  node: Phaser.GameObjects.Container;
  pic: Phaser.GameObjects.Container;
  busy: boolean;
}

/** The round hammer button on the title: a wooden plate with a little hammer and a star. */
export function decorButton(scene: Phaser.Scene, x: number, y: number, onTap: () => void): Phaser.GameObjects.GameObject[] {
  const size = DECOR_BUTTON;
  const plate = slice(scene, 'frame', x - size / 2, y - size / 2, size, size);
  const pen = scene.add.graphics({ x, y });
  pen.setRotation(0.65);
  pen.fillStyle(0xa0662b, 1);
  pen.fillRoundedRect(-9, -22, 18, 88, 6);
  pen.lineStyle(4, 0x5a3412, 1);
  pen.strokeRoundedRect(-9, -22, 18, 88, 6);
  pen.fillStyle(0x9aa5ad, 1);
  pen.fillRoundedRect(-38, -50, 76, 38, 10);
  pen.strokeRoundedRect(-38, -50, 76, 38, 10);
  const spark = scene.add.graphics({ x: x + 40, y: y - 40 });
  drawStar(spark, 0, 0, 22, 0xffd24a);
  const hit = scene.add.rectangle(x, y, size, size, 0xffffff, 0.001);
  hit.setInteractive({ useHandCursor: false });
  hit.on('pointerdown', () => {
    audioBus.play('tap');
    onTap();
  });
  return [plate, pen, spark, hit];
}

/** Switch every picture-in-hand input on or off, through containers. */
function setInputDeep(object: Phaser.GameObjects.GameObject, on: boolean): void {
  if (object.input) object.input.enabled = on;
  if (object instanceof Phaser.GameObjects.Container) for (const child of object.list) setInputDeep(child, on);
}

/**
 * The treehouse decorations on the title: draws the ones this player placed, wiggles them when tapped,
 * and runs decorate mode (shelf, buying, dragging, putting away).
 */
export class TitleDecor {
  private readonly sprites = new Map<string, Placed>();
  private readonly offset: number;
  private mode: 'play' | 'decorate' = 'play';
  private ui: Phaser.GameObjects.GameObject[] = [];
  private shelfParts: Phaser.GameObjects.GameObject[] = [];
  private modeParts: Phaser.GameObjects.GameObject[] = [];
  private glow: Phaser.GameObjects.Rectangle | null = null;
  private walletText: Phaser.GameObjects.Text | null = null;
  private scroll = 0;
  private scrollFrom: { world: number; scroll: number } | null = null;
  private downAt: { x: number; y: number } | null = null;
  private onMove: ((pointer: Phaser.Input.Pointer) => void) | null = null;
  private onUp: (() => void) | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly view: ViewRect,
    private readonly host: DecorHost,
  ) {
    this.offset = decorOffset(view);
  }

  /** Draw the placed decorations of one layer. Call 'back' before the squirrel and 'front' after it. */
  addLayer(layer: DecorDef['layer']): void {
    const save = this.host.getSave();
    if (!save) return;
    for (const def of placedIn(save, layer)) {
      const at = save.decor.placed[def.id]!;
      this.addSprite(def, at.x, at.y, false);
    }
  }

  /** The buttons and signs that hide while decorating. */
  setUi(objects: Phaser.GameObjects.GameObject[]): void {
    this.ui = objects;
  }

  destroy(): void {
    this.stopScrollListeners();
    this.sprites.clear();
  }

  private addSprite(def: DecorDef, x: number, y: number, pop: boolean): Placed {
    this.sprites.get(def.id)?.node.destroy();
    const side = Math.max(DECOR_BASE * def.scale, 110);
    const node = this.scene.add.container(x + this.offset, y).setDepth(def.layer === 'back' ? DEPTH_BACK : DEPTH_FRONT);
    const pic = decorPicture(this.scene, def, DECOR_BASE * def.scale);
    node.add(pic);
    node.setSize(side, side);
    node.setInteractive({ useHandCursor: false });
    this.scene.input.setDraggable(node, this.mode === 'decorate');
    const entry: Placed = { def, node, pic, busy: false };
    this.sprites.set(def.id, entry);
    node.on('pointerdown', () => {
      if (this.mode === 'play') this.wiggle(entry);
    });
    node.on('dragstart', () => {
      node.setDepth(DEPTH_HELD).setScale(1.08);
    });
    node.on('drag', (pointer: Phaser.Input.Pointer, dragX: number, dragY: number) => {
      const spot = clampSpot(dragX - this.offset, dragY);
      node.setPosition(spot.x + this.offset, spot.y);
      this.glow?.setVisible(overShelf(this.view, pointer.worldY));
    });
    node.on('dragend', (pointer: Phaser.Input.Pointer) => {
      node.setScale(1).setDepth(def.layer === 'back' ? DEPTH_BACK : DEPTH_FRONT);
      this.glow?.setVisible(false);
      if (overShelf(this.view, pointer.worldY)) this.putAway(def);
      else this.moveTo(def, node.x - this.offset, node.y);
    });
    if (pop) {
      node.setScale(0);
      this.scene.tweens.add({ targets: node, scale: 1, duration: 380, ease: 'Back.easeOut' });
      sparkle(this.scene, node.x, node.y, DEPTH_HELD);
    }
    return entry;
  }

  /** A tap outside decorate mode: wiggle a little and make its sound. */
  private wiggle(entry: Placed): void {
    if (entry.busy) return;
    entry.busy = true;
    audioBus.play(entry.def.cue);
    const { pic, def } = entry;
    const done = (): void => {
      pic.setAngle(0).setPosition(0, 0).setScale(1).setAlpha(1);
      entry.busy = false;
    };
    const tweens = this.scene.tweens;
    switch (def.wiggle) {
      case 'swing':
        tweens.add({ targets: pic, angle: { from: -16, to: 16 }, duration: 300, yoyo: true, repeat: 2, ease: 'Sine.easeInOut', onComplete: done });
        break;
      case 'sway':
        tweens.add({ targets: pic, angle: { from: -7, to: 7 }, duration: 130, yoyo: true, repeat: 4, onComplete: done });
        break;
      case 'twinkle':
        tweens.add({ targets: pic, alpha: 0.35, scale: 1.08, duration: 110, yoyo: true, repeat: 5, onComplete: done });
        break;
      case 'chirp':
        tweens.add({ targets: pic, y: -40, scaleY: 1.1, duration: 120, yoyo: true, repeat: 3, ease: 'Quad.easeOut', onComplete: done });
        break;
      case 'hop':
        tweens.add({ targets: pic, y: -55, duration: 200, yoyo: true, ease: 'Quad.easeOut', onComplete: done });
        break;
    }
  }

  // ----- the save -----

  private current(): SaveData | undefined {
    return this.host.getSave();
  }

  private moveTo(def: DecorDef, x: number, y: number): void {
    const save = this.current();
    if (save) this.host.setSave(place(save, def.id, x, y));
  }

  private putAway(def: DecorDef): void {
    const save = this.current();
    if (!save) return;
    this.host.setSave(putAway(save, def.id));
    const entry = this.sprites.get(def.id);
    this.sprites.delete(def.id);
    if (entry) {
      audioBus.play('pop');
      this.scene.tweens.add({ targets: entry.node, scale: 0, alpha: 0, duration: 220, onComplete: () => entry.node.destroy() });
    }
    this.refresh();
  }

  /** A shelf tap: buy it, put it out, shake when it costs too much, or wiggle it when it is already out. */
  private slotTap(def: DecorDef, slot: Phaser.GameObjects.Container): void {
    const save = this.current();
    if (!save) return;
    speak(def.name);
    if (!owns(save, def.id)) {
      if (!canBuy(save, def.id)) {
        audioBus.play('tap');
        this.scene.tweens.add({ targets: slot, x: slot.x + 14, duration: 55, yoyo: true, repeat: 3 });
        return;
      }
      this.host.setSave(buy(save, def.id));
      audioBus.play('powerup');
      audioBus.play('place');
      const at = this.host.getSave()!.decor.placed[def.id]!;
      this.addSprite(def, at.x, at.y, true);
      this.refresh();
      return;
    }
    if (!isPlaced(save, def.id)) {
      const next = place(save, def.id, def.defaultSpot.x, def.defaultSpot.y);
      this.host.setSave(next);
      audioBus.play('place');
      this.addSprite(def, def.defaultSpot.x, def.defaultSpot.y, true);
      this.refresh();
      return;
    }
    const entry = this.sprites.get(def.id);
    if (entry) {
      this.scene.tweens.add({ targets: entry.node, scale: 1.2, duration: 140, yoyo: true });
      audioBus.play('tap');
    }
  }

  // ----- decorate mode -----

  enter(): void {
    if (this.mode === 'decorate') return;
    this.mode = 'decorate';
    for (const object of this.ui) {
      (object as Phaser.GameObjects.GameObject & { setVisible(on: boolean): unknown }).setVisible(false);
      setInputDeep(object, false);
    }
    for (const { node } of this.sprites.values()) this.scene.input.setDraggable(node, true);
    this.buildChrome();
    this.buildShelf();
    this.startScrollListeners();
  }

  leave(): void {
    if (this.mode === 'play') return;
    this.mode = 'play';
    this.stopScrollListeners();
    for (const part of [...this.shelfParts, ...this.modeParts]) part.destroy();
    this.shelfParts = [];
    this.modeParts = [];
    this.glow = null;
    this.walletText = null;
    for (const object of this.ui) {
      (object as Phaser.GameObjects.GameObject & { setVisible(on: boolean): unknown }).setVisible(true);
      setInputDeep(object, true);
    }
    for (const { node } of this.sprites.values()) this.scene.input.setDraggable(node, false);
  }

  /** The wallet badge and the big check button. They stay while the shelf is redrawn. */
  private buildChrome(): void {
    const scene = this.scene;
    const D = DEPTH_SHELF + 3;
    const wal = walletBadgeSpot(this.view);
    const box = scene.add.rectangle(wal.x + 110, wal.y, 220, 90, 0x5d3a1a, 0.9).setStrokeStyle(4, 0xffd24a).setDepth(D);
    const pen = scene.add.graphics().setDepth(D + 1);
    drawStar(pen, wal.x + 52, wal.y, 36, 0xffd24a);
    this.walletText = scene.add.text(wal.x + 100, wal.y + 2, '0', woodText(52)).setOrigin(0, 0.5).setDepth(D + 1);

    const at = checkSpot(this.view);
    const disc = scene.add.graphics().setDepth(D);
    disc.fillStyle(0x000000, 0.25);
    disc.fillCircle(at.x, at.y + 6, CHECK_BUTTON / 2);
    disc.fillStyle(0x43a047, 1);
    disc.fillCircle(at.x, at.y, CHECK_BUTTON / 2);
    disc.lineStyle(10, 0xfff3d0, 1);
    disc.strokeCircle(at.x, at.y, CHECK_BUTTON / 2);
    disc.lineStyle(20, 0xffffff, 1);
    disc.beginPath();
    disc.moveTo(at.x - 36, at.y + 2);
    disc.lineTo(at.x - 8, at.y + 30);
    disc.lineTo(at.x + 40, at.y - 28);
    disc.strokePath();
    const hit = scene.add.rectangle(at.x, at.y, CHECK_BUTTON, CHECK_BUTTON, 0xffffff, 0.001).setDepth(D + 1);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => {
      audioBus.play('tap');
      this.leave();
    });
    this.modeParts.push(box, pen, this.walletText, disc, hit);
  }

  private refresh(): void {
    const save = this.current();
    this.walletText?.setText(String(save ? wallet(save) : 0));
    // Redraw after the current tap finishes, so the thing being tapped is not destroyed mid-event.
    this.scene.time.delayedCall(0, () => {
      if (this.mode === 'decorate') this.buildShelf();
    });
  }

  private buildShelf(): void {
    for (const part of this.shelfParts) part.destroy();
    this.shelfParts = [];
    const save = this.current();
    if (!save) return;
    const scene = this.scene;
    const view = this.view;
    const shelf = shelfRect(view);
    const defs = decorationsData.decorations;
    this.walletText?.setText(String(wallet(save)));

    const bar = scene.add.graphics().setDepth(DEPTH_SHELF);
    bar.fillStyle(0x8a5a2b, 1);
    bar.fillRect(view.left, shelf.top, view.width, shelf.h);
    bar.fillStyle(0xb07a3e, 1);
    bar.fillRect(view.left, shelf.top, view.width, 18);
    bar.lineStyle(4, 0x5a3412, 0.6);
    for (let y = shelf.top + 80; y < view.bottom; y += 80) bar.lineBetween(view.left, y, view.right, y);
    bar.lineStyle(6, 0x4a2a12, 1);
    bar.lineBetween(view.left, shelf.top, view.right, shelf.top);
    this.glow = scene.add.rectangle(shelf.x, shelf.y, shelf.w, shelf.h, 0xffffff, 0.3).setDepth(DEPTH_SHELF + 1).setVisible(false);
    const blocker = scene.add.rectangle(shelf.x, shelf.y, shelf.w, shelf.h, 0xffffff, 0.001).setDepth(DEPTH_SHELF);
    blocker.setInteractive({ useHandCursor: false });
    blocker.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.beginScroll(pointer));
    this.shelfParts.push(bar, this.glow, blocker);

    this.scroll = clampShelfScroll(this.scroll, defs.length, view.width);
    const slots = shelfSlots(view, defs.length);
    defs.forEach((def, n) => {
      const at = slots[n]!;
      const owned = owns(save, def.id);
      const affordable = owned || canBuy(save, def.id);
      const slot = scene.add.container(at.x + this.scroll, at.y).setDepth(DEPTH_SHELF + 2);
      slot.add(slice(scene, 'frame', -SHELF_SLOT / 2, -SHELF_SLOT / 2, SHELF_SLOT, SHELF_SLOT));
      const pic = decorPicture(scene, def, SHELF_SLOT * 0.7);
      pic.setPosition(0, -10);
      if (!affordable) pic.setAlpha(0.4);
      slot.add(pic);
      if (owned) {
        const dot = scene.add.circle(SHELF_SLOT / 2 - 18, -SHELF_SLOT / 2 + 18, 30, 0x43a047).setStrokeStyle(5, 0xfff3d0);
        const tick = scene.add.graphics();
        tick.lineStyle(9, 0xffffff, 1);
        tick.beginPath();
        tick.moveTo(dot.x - 14, dot.y + 1);
        tick.lineTo(dot.x - 4, dot.y + 12);
        tick.lineTo(dot.x + 15, dot.y - 11);
        tick.strokePath();
        slot.add([dot, tick]);
      } else {
        const pill = scene.add.rectangle(0, SHELF_SLOT / 2 - 12, 118, 46, affordable ? 0xfff3d0 : 0xcfc7b8).setStrokeStyle(4, 0x4a2a12);
        const pen = scene.add.graphics();
        drawStar(pen, -30, SHELF_SLOT / 2 - 12, 18, affordable ? 0xffb300 : 0x9e9e9e);
        const price = scene.add.text(2, SHELF_SLOT / 2 - 11, String(def.price), inkText(34)).setOrigin(0, 0.5);
        slot.add([pill, pen, price]);
      }
      const hit = scene.add.rectangle(0, 0, SHELF_SLOT, SHELF_SLOT, 0xffffff, 0.001);
      hit.setInteractive({ useHandCursor: false });
      hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.beginScroll(pointer));
      hit.on('pointerup', (pointer: Phaser.Input.Pointer) => {
        const start = this.downAt;
        if (start && Math.hypot(pointer.worldX - start.x, pointer.worldY - start.y) < TAP_SLOP) this.slotTap(def, slot);
      });
      slot.add(hit);
      this.shelfParts.push(slot);
    });
  }

  private beginScroll(pointer: Phaser.Input.Pointer): void {
    this.downAt = { x: pointer.worldX, y: pointer.worldY };
    this.scrollFrom = { world: pointer.worldX, scroll: this.scroll };
  }

  private startScrollListeners(): void {
    this.onMove = (pointer): void => {
      const from = this.scrollFrom;
      if (!from || !pointer.isDown) return;
      const next = clampShelfScroll(from.scroll + (pointer.worldX - from.world), decorationsData.decorations.length, this.view.width);
      if (next === this.scroll) return;
      const shift = next - this.scroll;
      this.scroll = next;
      for (const part of this.shelfParts) {
        if (part instanceof Phaser.GameObjects.Container) part.x += shift;
      }
    };
    this.onUp = (): void => {
      this.scrollFrom = null;
    };
    this.scene.input.on('pointermove', this.onMove);
    this.scene.input.on('pointerup', this.onUp);
  }

  private stopScrollListeners(): void {
    if (this.onMove) this.scene.input.off('pointermove', this.onMove);
    if (this.onUp) this.scene.input.off('pointerup', this.onUp);
    this.onMove = null;
    this.onUp = null;
  }
}
