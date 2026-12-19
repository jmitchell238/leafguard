import Phaser from 'phaser';
import { log } from '../../platform/log';
import { audioBus } from '../../audio/audio';
import { dailyMapFor } from '../../data/daily';
import { dailyMapConfig } from '../../data/dailyMap';
import { loadGameData } from '../../data/load';
import type { MapDef } from '../../data/schema';
import { unlockedMapIds } from '../../save/migrate';
import { today } from '../../platform/today';
import { debugNow, openMaps } from '../../save/debug';
import { dailyStickerDef } from '../../save/dailySticker';
import { dailyDateFor, dailyOffsetNow } from '../../save/dailyOffset';
import { dailyMapId } from '../../sim/dailyMap';
import type { SaveData } from '../../save/types';
import { drawBackdrop } from '../ui/backdrop';
import { HUD_ART, glyphKey } from '../ui/icons';
import { dailyCardParts, dailyCardRect, mapThumb } from '../ui/dailyCard';
import { drawSticker } from '../ui/sticker';
import { cardParts, mapGridLayout } from '../ui/mapCards';
import { FONT, contentOf, pictureSign, slice, woodText } from '../ui/menu';
import { centerOf, cellCenters, opticalY } from '../ui/place';
import type { Rect } from '../ui/place';
import { bindView } from '../view/viewport';
import type { ViewContext, ViewRect } from '../view/viewport';

/** Ten levels, each a painted card: the map, its name, and up to three stars (its best). Maps open in order. */
export class MapSelectScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  create(): void {
    audioBus.setTrack('menu');
    this.cameras.main.setBackgroundColor('#f3d7a4');
    bindView(this, { rebuild: (ctx) => this.build(ctx) });
  }

  private build(ctx: ViewContext): void {
    const { view } = ctx;
    drawBackdrop(this, view);
    const data = loadGameData();
    const save = this.registry.get('save') as SaveData | undefined;
    const open = openMaps(unlockedMapIds(data, save?.stars ?? {}), data.maps.map((map) => map.id), debugNow());
    const grid = mapGridLayout(view, data.maps.length);
    data.maps.forEach((map, n) => {
      const at = grid.centers[n];
      if (at) this.drawCard(map, at.x, at.y, grid.cardW, grid.cardH, open.has(map.id), save?.best[map.id] ?? 0);
    });

    const date = dailyDateFor(today(), dailyOffsetNow());
    this.drawDailyCard(view, date, dailyMapFor(data, date), save?.stickers?.[dailyMapId(date)] !== undefined);

    const back = pictureSign(this, view.left + 140, view.bottom - 160, 180, 'ui/btn_back', () => this.scene.start('Title'));
  }

  /**
   * The Daily Surprise: a wrapped present with a tiny picture of today's map and a round slot for the day's sticker.
   * The slot is an empty dotted ring until the map is won, then holds the sticker. No words: the picture says it.
   */
  private drawDailyCard(view: ViewRect, date: string, map: MapDef, won: boolean): void {
    const card = dailyCardRect(view);
    const parts = dailyCardParts();
    const root = this.add.container(card.x, card.y);
    const pen = this.add.graphics();
    root.add(pen);
    const colors = dailyMapConfig.themes.find((entry) => entry.theme === map.theme) ?? dailyMapConfig.themes[0]!;
    const hex = (text: string): number => Number.parseInt(text.slice(1), 16);

    // Wrapping paper, a red edge and a gold ribbon crossing the card.
    pen.fillStyle(0xfff3d6, 1);
    pen.fillRoundedRect(0, 0, card.w, card.h, 34);
    pen.fillStyle(0xffc928, 1);
    pen.fillRect(card.w / 2 - 22, 0, 44, card.h);
    pen.lineStyle(10, 0xd6334a, 1);
    pen.strokeRoundedRect(5, 5, card.w - 10, card.h - 10, 30);
    pen.fillStyle(0xffffff, 0.9);
    for (let n = 0; n < 14; n++) pen.fillCircle(46 + n * 36, 5, 4);

    // Today's map, small: ground, road, scenery, treehouse.
    const thumb = mapThumb(map, parts.thumb);
    const tx = parts.thumb.x;
    const ty = parts.thumb.y;
    pen.fillStyle(0x7a4a24, 1);
    pen.fillRoundedRect(tx - 5, ty - 5, parts.thumb.w + 10, parts.thumb.h + 10, 16);
    pen.fillStyle(hex(colors.ground), 1);
    pen.fillRoundedRect(tx, ty, parts.thumb.w, parts.thumb.h, 12);
    for (const blocker of thumb.blockers) {
      pen.fillStyle(blocker.kind === 'tree' ? 0x2f7d32 : blocker.kind === 'rock' ? 0x8d8d8d : 0x4aa3df, 1);
      pen.fillRoundedRect(tx + blocker.x, ty + blocker.y, blocker.w, Math.max(6, blocker.h), 5);
    }
    for (const [width, color] of [
      [thumb.roadWidth + 4, hex(colors.edge)],
      [thumb.roadWidth, hex(colors.road)],
    ] as const) {
      pen.lineStyle(width, color, 1);
      for (const road of thumb.roads) {
        pen.beginPath();
        road.forEach((p, i) => (i === 0 ? pen.moveTo(tx + p[0], ty + p[1]) : pen.lineTo(tx + p[0], ty + p[1])));
        pen.strokePath();
      }
    }
    pen.fillStyle(0x8a5a2a, 1);
    pen.fillRect(tx + thumb.house[0] - 9, ty + thumb.house[1] - 20, 18, 16);
    pen.fillStyle(0xd6334a, 1);
    pen.fillTriangle(tx + thumb.house[0] - 12, ty + thumb.house[1] - 19, tx + thumb.house[0] + 12, ty + thumb.house[1] - 19, tx + thumb.house[0], ty + thumb.house[1] - 34);

    // The sticker slot.
    const slot = parts.slot;
    if (won) {
      root.add(drawSticker(this, slot.x, slot.y, dailyStickerDef(date), slot.size, true));
    } else {
      pen.fillStyle(0xffffff, 0.85);
      pen.fillCircle(slot.x, slot.y, slot.size * 0.42);
      pen.lineStyle(7, 0xd6334a, 0.8);
      for (let n = 0; n < 16; n++) {
        const a = (n * Math.PI * 2) / 16;
        pen.beginPath();
        pen.arc(slot.x, slot.y, slot.size * 0.42, a, a + 0.22);
        pen.strokePath();
      }
      root.add(this.add.text(slot.x, slot.y + opticalY(110), '?', woodText(110, { fontFamily: FONT })).setOrigin(0.5));
    }
    // A bow on top of the present.
    const bow = this.add.graphics();
    const bx = card.w / 2;
    bow.fillStyle(0xd6334a, 1);
    bow.fillEllipse(bx - 30, 2, 54, 40);
    bow.fillEllipse(bx + 30, 2, 54, 40);
    bow.fillStyle(0xa82339, 1);
    bow.fillCircle(bx, 4, 15);
    root.add(bow);
    // Debug only: how many days ahead this preview is.
    const ahead = dailyOffsetNow();
    if (ahead > 0) root.add(this.add.text(10, card.h - 28, `+${ahead}`, woodText(26, { fontFamily: FONT })).setOrigin(0, 0.5));

    const hit = this.add.rectangle(card.w / 2, card.h / 2, card.w, card.h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => this.pick(dailyMapId(date)));
    root.add(hit);
  }

  private drawCard(map: MapDef, cx: number, cy: number, w: number, h: number, unlocked: boolean, earned: number): void {
    const parts = cardParts(w, h);
    const root = this.add.container(cx, cy);
    // Children are placed from the card's top-left, so shift them to the container's middle.
    const at = (rect: Rect): { x: number; y: number } => ({ x: rect.x - w / 2, y: rect.y - h / 2 });

    const frame = slice(this, 'frame', -w / 2, -h / 2, w, h);
    root.add(frame);
    this.addPicture(root, map, parts.picture, at(parts.picture), unlocked);

    const plankAt = at(parts.plank);
    root.add(slice(this, 'plank', plankAt.x, plankAt.y, parts.plank.w, parts.plank.h));
    const plankText = centerOf(contentOf('plank', parts.plank.w, parts.plank.h));
    const size = Math.max(20, Math.min(34, Math.floor(parts.plank.w / (map.name.length * 0.62))));
    root.add(
      this.add
        .text(plankAt.x + plankText.x, plankAt.y + plankText.y + opticalY(size), map.name, woodText(size, { fontFamily: FONT }))
        .setOrigin(0.5),
    );

    {
      // Every card shows three stars, filled up to its best; a locked card shows them empty, under the padlock.
      const starSize = Math.min(parts.stars.h, parts.stars.w / 3);
      const starsAt = at(parts.stars);
      const slots = cellCenters(3, starsAt.x, parts.stars.w);
      slots.forEach((x, index) => {
        root.add(this.add.image(x, starsAt.y + parts.stars.h / 2, unlocked && index < earned ? 'ui/star_on' : 'ui/star_off').setDisplaySize(starSize, starSize).setAlpha(unlocked ? 1 : 0.55));
      });
    }

    const hit = this.add.rectangle(0, 0, w, h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => (unlocked ? this.pick(map.id) : this.shake(root, cx)));
    root.add(hit);
  }

  /** The map picture, cropped to fill its box. Without the picture: the meadow sign, or a parchment card. */
  private addPicture(root: Phaser.GameObjects.Container, map: MapDef, box: Rect, at: { x: number; y: number }, unlocked: boolean): void {
    const mid = { x: at.x + box.w / 2, y: at.y + box.h / 2 };
    const key = `ui/map_${map.id}`;
    const pieces: Phaser.GameObjects.Image[] = [];
    if (this.textures.exists(key)) {
      const frame = this.textures.getFrame(key);
      const cover = Math.max(box.w / frame.width, box.h / frame.height);
      const cropW = box.w / cover;
      const cropH = box.h / cover;
      const picture = this.add
        .image(mid.x, mid.y, key)
        .setScale(cover)
        .setCrop((frame.width - cropW) / 2, (frame.height - cropH) / 2, cropW, cropH);
      pieces.push(picture);
    } else {
      root.add(slice(this, 'parchment', at.x, at.y, box.w, box.h));
      if (map.id === 'meadow' && this.textures.exists('ui/btn_meadow')) {
        const sign = this.add.image(mid.x, mid.y, 'ui/btn_meadow');
        const fit = Math.min(box.w / sign.width, box.h / sign.height) * 0.9;
        sign.setScale(fit);
        pieces.push(sign);
      }
    }
    for (const piece of pieces) {
      if (!unlocked) piece.setTint(0x6f6f6f).setAlpha(0.75);
      root.add(piece);
    }
    if (!unlocked) {
      const disc = Math.min(box.w, box.h) * 0.55;
      root.add(this.add.image(mid.x, mid.y, HUD_ART.discBig.key).setDisplaySize(disc, disc));
      root.add(this.add.image(mid.x, mid.y, glyphKey('lock')).setDisplaySize(disc * 0.56, disc * 0.56));
    }
  }

  private shake(root: Phaser.GameObjects.Container, home: number): void {
    this.tweens.killTweensOf(root);
    root.x = home;
    this.tweens.add({ targets: root, x: home + 12, duration: 50, yoyo: true, repeat: 2, onComplete: () => (root.x = home) });
  }

  private pick(mapId: string): void {
    log('tap', 'Map chosen', { map: mapId });
    this.registry.set('mapId', mapId);
    this.scene.start('Difficulty');
  }
}
