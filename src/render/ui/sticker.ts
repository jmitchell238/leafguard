import Phaser from 'phaser';
import type { StickerDef } from '../../data/stickers';
import { isGold, tiltFor } from '../../save/stickers';
import { ensureDailyBadge } from './dailyBadge';
import { drawStar } from './menu';

/** The art to show: the sticker's own texture, or a plain berry gloop when it is missing, so a sticker is never blank. */
export function stickerKey(textures: { exists(key: string): boolean }, def: StickerDef): string {
  return textures.exists(def.art) ? def.art : 'gloop/berry/idle_00';
}

/** The eight directions that make a die-cut outline around any picture (a white copy pushed out each way). */
const RING = Array.from({ length: 8 }, (_, n) => ({ x: Math.cos((n * Math.PI) / 4), y: Math.sin((n * Math.PI) / 4) }));

function filled(image: Phaser.GameObjects.Image, color: number, alpha = 1): Phaser.GameObjects.Image {
  return image.setTint(color).setTintMode(Phaser.TintModes.FILL).setAlpha(alpha);
}

/**
 * One sticker, centered on (x, y), fitting inside a `size` square. Earned: full color with a white (gold for
 * the 3-star kinds) die-cut border, a soft shadow and a small tilt that is the same every time. Not earned: a dark grey silhouette.
 */
export function drawSticker(scene: Phaser.Scene, x: number, y: number, def: StickerDef, size: number, earned: boolean): Phaser.GameObjects.Container {
  const key = ensureDailyBadge(scene, def) ?? stickerKey(scene.textures, def);
  const frame = scene.textures.getFrame(key);
  const fit = (size * 0.84) / Math.max(frame.width, frame.height);
  const w = frame.width * fit;
  const h = frame.height * fit;
  const root = scene.add.container(x, y);
  root.setAngle(tiltFor(def.id));
  if (!earned) {
    root.add(filled(scene.add.image(0, 0, key).setDisplaySize(w, h), 0x3a3a3a, 0.5));
    return root;
  }
  const border = Math.max(5, size * 0.05);
  const edge = isGold(def) ? 0xffc928 : 0xffffff;
  // Shadow first: the same ring, pushed down and to the right, dark and faint.
  for (const dir of RING) {
    root.add(filled(scene.add.image(dir.x * border + border * 0.5, dir.y * border + border * 0.9, key).setDisplaySize(w, h), 0x000000, 0.12));
  }
  for (const dir of RING) {
    root.add(filled(scene.add.image(dir.x * border, dir.y * border, key).setDisplaySize(w, h), edge, 1));
  }
  // Fill the gaps between the eight copies so the border is solid.
  root.add(filled(scene.add.image(0, 0, key).setDisplaySize(w + border * 1.6, h + border * 1.6), edge, 1));
  root.add(scene.add.image(0, 0, key).setDisplaySize(w, h));
  if (isGold(def)) {
    const pen = scene.add.graphics();
    drawStar(pen, w / 2 - size * 0.02, -h / 2 + size * 0.02, size * 0.14, 0xffd24a);
    root.add(pen);
  }
  return root;
}
