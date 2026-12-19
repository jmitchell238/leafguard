import type Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { drawStar, slice } from './menu';

/** A little closed sticker book, drawn with shapes (there is no painted one): red cover, cream pages, a gold star and a sticker peeking out. */
export function drawBookIcon(scene: Phaser.Scene, x: number, y: number, size: number): Phaser.GameObjects.Graphics {
  const pen = scene.add.graphics({ x, y });
  const w = size * 0.62;
  const h = size * 0.74;
  const left = -w / 2;
  const top = -h / 2;
  // pages (cream edge on the right and bottom)
  pen.fillStyle(0xfff3d0, 1);
  pen.fillRoundedRect(left + 8, top + 8, w, h, 10);
  pen.lineStyle(3, 0xc9a96e, 1);
  pen.strokeRoundedRect(left + 8, top + 8, w, h, 10);
  // cover
  pen.fillStyle(0xd84a3a, 1);
  pen.fillRoundedRect(left, top, w, h, 12);
  pen.lineStyle(5, 0x7a2a1e, 1);
  pen.strokeRoundedRect(left, top, w, h, 12);
  // spine
  pen.fillStyle(0xa8352a, 1);
  pen.fillRoundedRect(left, top, w * 0.14, h, { tl: 12, bl: 12, tr: 0, br: 0 });
  // star label
  pen.fillStyle(0xfff3d0, 1);
  pen.fillRoundedRect(left + w * 0.3, top + h * 0.16, w * 0.58, h * 0.46, 10);
  drawStar(pen, left + w * 0.59, top + h * 0.39, w * 0.2, 0xffc928);
  // a green sticker corner peeking out of the bottom
  pen.fillStyle(0x66bb6a, 1);
  pen.fillCircle(left + w * 0.62, top + h * 0.82, w * 0.12);
  pen.lineStyle(4, 0xffffff, 1);
  pen.strokeCircle(left + w * 0.62, top + h * 0.82, w * 0.12);
  return pen;
}

/** The title screen's book button: a wooden plate with the book on it. */
export function bookButton(scene: Phaser.Scene, x: number, y: number, size: number, onTap: () => void): void {
  slice(scene, 'frame', x - size / 2, y - size / 2, size, size);
  drawBookIcon(scene, x, y, size);
  const hit = scene.add.rectangle(x, y, size, size, 0xffffff, 0.001);
  hit.setInteractive({ useHandCursor: false });
  hit.on('pointerdown', () => {
    audioBus.play('tap');
    onTap();
  });
}
