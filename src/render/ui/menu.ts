import type Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { HUD_ART, glyphKey } from './icons';
import type { Glyph, HudArt } from './icons';
import { insetRect, opticalY } from './place';
import type { Rect } from './place';

/** A painted sign. Height is in world units; width follows the picture. */
export function pictureSign(
  scene: Phaser.Scene,
  x: number,
  y: number,
  height: number,
  key: string,
  onPress: () => void,
): Phaser.GameObjects.Image {
  const image = scene.add.image(x, y, key);
  const frame = image.frame;
  const width = height * (frame.width / frame.height);
  image.setDisplaySize(Math.max(width, 110), Math.max(height, 110));
  image.setInteractive({ useHandCursor: false });
  image.on('pointerdown', () => {
    audioBus.play('tap');
    onPress();
  });
  return image;
}

/** A big picture button. The hit area is the whole plate. */
export function menuButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  onPress: () => void,
): Phaser.GameObjects.Container {
  const plate = scene.add.graphics();
  plate.fillStyle(color, 1);
  plate.fillRoundedRect(0, 0, w, h, 28);
  const root = scene.add.container(x, y, plate);
  const hit = scene.add.rectangle(w / 2, h / 2, w, h, 0xffffff, 0.001);
  hit.setInteractive({ useHandCursor: false });
  root.add(hit);
  hit.on('pointerdown', () => {
    audioBus.play('tap');
    onPress();
  });
  return root;
}

/** A five-point star, drawn from its center. */
export function drawStar(pen: Phaser.GameObjects.Graphics, x: number, y: number, radius: number, color: number): void {
  pen.fillStyle(color, 1);
  pen.beginPath();
  for (let n = 0; n < 10; n++) {
    const angle = -Math.PI / 2 + (n * Math.PI) / 5;
    const distance = n % 2 === 0 ? radius : radius * 0.45;
    const px = x + Math.cos(angle) * distance;
    const py = y + Math.sin(angle) * distance;
    if (n === 0) pen.moveTo(px, py);
    else pen.lineTo(px, py);
  }
  pen.closePath();
  pen.fillPath();
}

/** Bold, rounded system fonts. The browser picks the first one the player has. */
export const FONT = "'Arial Rounded MT Bold', 'Trebuchet MS', Verdana, 'Segoe UI', sans-serif";

/** Cream letters with a dark-brown edge, for text that sits on wood or over the meadow. */
export function woodText(size: number, extra: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT,
    fontStyle: 'bold',
    fontSize: `${size}px`,
    color: '#fff3d0',
    stroke: '#4a2a12',
    strokeThickness: Math.max(4, Math.round(size / 6)),
    shadow: { offsetX: 0, offsetY: Math.max(2, Math.round(size / 14)), color: '#2e1708', blur: 0, fill: true, stroke: true },
    ...extra,
  };
}

/** Dark-brown letters for text that sits on parchment. */
export function inkText(size: number, extra: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT, fontStyle: 'bold', fontSize: `${size}px`, color: '#4a2a12', ...extra };
}

/** A painted wood or parchment panel that keeps its corners (and leaves) when it grows. Top-left origin. */
export function slice(scene: Phaser.Scene, kind: HudArt, x: number, y: number, w: number, h: number): Phaser.GameObjects.NineSlice {
  const art = HUD_ART[kind];
  const [l, r, t, b] = art.slice;
  return scene.add.nineslice(x, y, art.key, undefined, w, h, l, r, t, b).setOrigin(0, 0);
}

/** Where text and pictures go inside a panel of this kind and size, relative to the panel's top-left. */
export function contentOf(kind: HudArt, w: number, h: number): Rect {
  return insetRect(w, h, HUD_ART[kind].content);
}

/** A painted icon, centered on (0, 0) of whatever holds it. Icons carry their own outline, so they are never tinted. */
export function glyphMark(scene: Phaser.Scene, name: Glyph, size: number): Phaser.GameObjects.Image {
  return scene.add.image(0, 0, glyphKey(name)).setDisplaySize(size, size);
}

export interface RoundButton {
  root: Phaser.GameObjects.Container;
  disc: Phaser.GameObjects.Image;
  mark: Phaser.GameObjects.Image;
}

/** The wooden disc for a button this big. The small one keeps its rim in proportion. */
export function discKey(diameter: number): string {
  return diameter > 140 ? HUD_ART.discBig.key : HUD_ART.discSmall.key;
}

/** A round wooden button with a painted icon centered on it. (x, y) is its center. Squashes a little while held. */
export function roundButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  diameter: number,
  glyph: Glyph,
  onPress: () => void,
): RoundButton {
  const key = discKey(diameter);
  const shade = scene.add.image(0, diameter * 0.035, key).setDisplaySize(diameter, diameter).setTint(0x000000).setAlpha(0.28);
  const disc = scene.add.image(0, 0, key).setDisplaySize(diameter, diameter);
  const mark = glyphMark(scene, glyph, diameter * 0.52);
  const hit = scene.add.rectangle(0, 0, diameter, diameter, 0xffffff, 0.001);
  hit.setInteractive({ useHandCursor: false });
  const root = scene.add.container(x, y, [shade, disc, mark, hit]);
  hit.on('pointerdown', () => {
    root.setScale(0.94);
    audioBus.play('tap');
    onPress();
  });
  hit.on('pointerup', () => root.setScale(1));
  hit.on('pointerout', () => root.setScale(1));
  return { root, disc, mark };
}

const LABEL_GAP = 12;

/** Height of a round button plus the word under it. */
export function labeledHeight(diameter: number): number {
  return diameter + LABEL_GAP + labelSize(diameter) * 1.25;
}

function labelSize(diameter: number): number {
  return Math.round(Math.min(44, diameter * 0.22));
}

/**
 * A round wooden button with a word centered under it. (cx, top) is the top-center of the whole block,
 * so blocks can be stacked and centered with stackTops.
 */
export function labeledRound(
  scene: Phaser.Scene,
  cx: number,
  top: number,
  diameter: number,
  glyph: Glyph,
  label: string,
  onPress: () => void,
  ink = true,
): RoundButton {
  const button = roundButton(scene, cx, top + diameter / 2, diameter, glyph, onPress);
  const size = labelSize(diameter);
  const style = ink ? inkText(size) : woodText(size);
  const y = top + diameter + LABEL_GAP + (size * 1.25) / 2 + opticalY(size);
  scene.add.text(cx, y, label, style).setOrigin(0.5);
  return button;
}
