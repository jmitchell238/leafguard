import type Phaser from 'phaser';
import type { DecorDef, DecorIcon } from '../../data/decorations';
import { drawStar } from './menu';

/** A decoration's picture is 256 x 256 units at scale 1. */
export const DECOR_BASE = 256;

/** The texture key of a decoration's painted picture. */
export function decorKey(def: DecorDef): string {
  return def.art.replace(/\.png$/, '');
}

function hex(color: string): number {
  return Number.parseInt(color.slice(1), 16);
}

function shade(color: number, factor: number): number {
  const r = Math.round(((color >> 16) & 255) * factor);
  const g = Math.round(((color >> 8) & 255) * factor);
  const b = Math.round((color & 255) * factor);
  return (r << 16) | (g << 8) | b;
}

/** Simple white pictures in a 256 box centred on (0, 0). Each is a few shapes. */
function drawIcon(pen: Phaser.GameObjects.Graphics, icon: DecorIcon, ink: number): void {
  const white = 0xffffff;
  pen.lineStyle(10, ink, 1);
  pen.fillStyle(white, 1);
  switch (icon) {
    case 'swing':
      pen.lineBetween(-45, -90, -45, 40);
      pen.lineBetween(45, -90, 45, 40);
      pen.fillRoundedRect(-70, 40, 140, 28, 10);
      pen.strokeRoundedRect(-70, 40, 140, 28, 10);
      break;
    case 'lights':
      pen.lineBetween(-95, -40, -45, 0);
      pen.lineBetween(-45, 0, 0, -40);
      pen.lineBetween(0, -40, 45, 0);
      pen.lineBetween(45, 0, 95, -40);
      for (const [x, y] of [[-45, 18], [0, -22], [45, 18]] as const) {
        pen.fillCircle(x, y, 20);
        pen.strokeCircle(x, y, 20);
      }
      break;
    case 'flag':
      pen.lineBetween(-40, -90, -40, 90);
      pen.fillTriangle(-40, -90, 80, -50, -40, -10);
      pen.strokeTriangle(-40, -90, 80, -50, -40, -10);
      break;
    case 'slide':
      pen.lineBetween(-80, -80, -80, 80);
      pen.lineBetween(-80, -50, 80, 70);
      pen.lineBetween(-80, -20, 50, 80);
      pen.strokeRoundedRect(-95, -95, 60, 20, 6);
      break;
    case 'house':
      pen.fillRoundedRect(-55, -20, 110, 100, 10);
      pen.strokeRoundedRect(-55, -20, 110, 100, 10);
      pen.fillTriangle(-75, -20, 0, -90, 75, -20);
      pen.strokeTriangle(-75, -20, 0, -90, 75, -20);
      pen.fillStyle(ink, 1);
      pen.fillCircle(0, 25, 20);
      break;
    case 'flower':
      pen.fillRoundedRect(-45, 20, 90, 70, 10);
      pen.strokeRoundedRect(-45, 20, 90, 70, 10);
      for (let n = 0; n < 5; n++) {
        const a = (n * Math.PI * 2) / 5 - Math.PI / 2;
        pen.fillCircle(Math.cos(a) * 34, -30 + Math.sin(a) * 34, 22);
      }
      pen.fillStyle(0xffd54f, 1);
      pen.fillCircle(0, -30, 20);
      break;
    case 'lantern':
      pen.lineBetween(0, -95, 0, -65);
      pen.fillRoundedRect(-40, -65, 80, 130, 18);
      pen.strokeRoundedRect(-40, -65, 80, 130, 18);
      pen.fillStyle(0xffd54f, 1);
      pen.fillCircle(0, 0, 24);
      break;
    case 'chime':
      pen.lineBetween(-60, -85, 60, -85);
      for (const [x, len] of [[-40, 100], [0, 140], [40, 80]] as const) {
        pen.lineBetween(x, -85, x, -85 + 20);
        pen.fillRoundedRect(x - 10, -65, 20, len, 8);
        pen.strokeRoundedRect(x - 10, -65, 20, len, 8);
      }
      break;
    case 'bird':
      pen.fillEllipse(0, 20, 130, 100);
      pen.strokeEllipse(0, 20, 130, 100);
      pen.fillCircle(45, -30, 32);
      pen.strokeCircle(45, -30, 32);
      pen.fillStyle(0xffb300, 1);
      pen.fillTriangle(75, -32, 105, -22, 75, -12);
      pen.fillStyle(ink, 1);
      pen.fillCircle(52, -36, 6);
      break;
    case 'hammock':
      pen.lineBetween(-90, -70, -90, 70);
      pen.lineBetween(90, -70, 90, 70);
      pen.beginPath();
      pen.moveTo(-90, -40);
      pen.lineTo(-40, 20);
      pen.lineTo(40, 20);
      pen.lineTo(90, -40);
      pen.strokePath();
      pen.fillRoundedRect(-40, 5, 80, 22, 10);
      break;
    case 'scope':
      pen.lineBetween(-30, 20, -60, 90);
      pen.lineBetween(-30, 20, 0, 90);
      pen.save();
      pen.translateCanvas(-10, -20);
      pen.rotateCanvas(-0.5);
      pen.fillRoundedRect(-80, -22, 150, 44, 12);
      pen.strokeRoundedRect(-80, -22, 150, 44, 12);
      pen.restore();
      break;
    case 'pumpkin':
      pen.fillEllipse(-30, 15, 80, 100);
      pen.fillEllipse(30, 15, 80, 100);
      pen.fillEllipse(0, 15, 80, 110);
      pen.strokeEllipse(0, 15, 80, 110);
      pen.fillStyle(0x558b2f, 1);
      pen.fillRoundedRect(-8, -70, 16, 30, 6);
      break;
  }
}

/** Drawn stand-in used until the painted picture is added: a rounded colored plate with a simple white picture. */
export function decorPlaceholder(scene: Phaser.Scene, def: DecorDef): Phaser.GameObjects.Graphics {
  const pen = scene.add.graphics();
  const color = hex(def.color);
  const edge = shade(color, 0.55);
  pen.fillStyle(0x000000, 0.18);
  pen.fillRoundedRect(-120, -112, 240, 240, 50);
  pen.fillStyle(color, 1);
  pen.fillRoundedRect(-120, -120, 240, 240, 50);
  pen.lineStyle(10, edge, 1);
  pen.strokeRoundedRect(-120, -120, 240, 240, 50);
  drawIcon(pen, def.icon, edge);
  return pen;
}

/**
 * A decoration's picture centred on (0, 0) of the returned container, `size` units wide.
 * The painted picture when it is loaded, otherwise the drawn stand-in.
 */
export function decorPicture(scene: Phaser.Scene, def: DecorDef, size: number): Phaser.GameObjects.Container {
  const root = scene.add.container(0, 0);
  const key = decorKey(def);
  if (scene.textures.exists(key)) {
    root.add(scene.add.image(0, 0, key).setDisplaySize(size, size));
  } else {
    const pen = decorPlaceholder(scene, def);
    pen.setScale(size / DECOR_BASE);
    root.add(pen);
  }
  root.setSize(size, size);
  return root;
}

/** A gold burst of little stars at (x, y). Over in under a second. */
export function sparkle(scene: Phaser.Scene, x: number, y: number, depth: number): void {
  for (let n = 0; n < 9; n++) {
    const pen = scene.add.graphics({ x, y }).setDepth(depth);
    drawStar(pen, 0, 0, 16 + (n % 3) * 6, n % 2 === 0 ? 0xffd24a : 0xfff3d0);
    const a = (n / 9) * Math.PI * 2;
    const far = 110 + (n % 3) * 35;
    scene.tweens.add({
      targets: pen,
      x: x + Math.cos(a) * far,
      y: y + Math.sin(a) * far,
      alpha: 0,
      angle: 180,
      duration: 650,
      ease: 'Quad.easeOut',
      onComplete: () => pen.destroy(),
    });
  }
}
