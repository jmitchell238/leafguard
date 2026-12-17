import Phaser from 'phaser';
import type { GameData } from '../data/load';
import { confettiFrame, friendFrame, gloopFrame, gloopModFrame, projectileFrame } from './art';

const CONFETTI = [0xf48fb1, 0xfff176, 0x81d4fa, 0xa5d6a7, 0xffcc80, 0xce93d8];

function hex(color: string): number {
  return Number.parseInt(color.slice(1), 16);
}

function stamp(scene: Phaser.Scene, key: string, width: number, height: number, draw: (pen: Phaser.GameObjects.Graphics) => void): void {
  if (scene.textures.exists(key)) return;
  const pen = scene.make.graphics({}, false);
  draw(pen);
  pen.generateTexture(key, width, height);
  pen.destroy();
}

/** Runtime pictures that use the same keys the real atlases will use. */
export function generatePlaceholders(scene: Phaser.Scene, data: GameData): void {
  for (const tower of data.towers) {
    const color = hex(tower.color);
    const letter = tower.name.trim().charAt(0).toUpperCase();
    stamp(scene, friendFrame(tower.id, 'base', 'idle', 0), 96, 96, (pen) => {
      pen.fillStyle(color, 1);
      pen.fillRoundedRect(8, 8, 80, 80, 18);
      pen.lineStyle(6, 0x24501a, 1);
      pen.strokeRoundedRect(8, 8, 80, 80, 18);
      pen.fillStyle(0xffffff, 1);
      drawLetter(pen, letter);
    });
  }

  for (const enemy of data.enemies) {
    if (enemy.boss) continue; // bosses are only painted pictures (boss/<id> in the gloops atlas)
    const color = hex(enemy.color);
    stamp(scene, gloopFrame(enemy.id, 'idle', 0), 96, 96, (pen) => {
      pen.fillStyle(color, 1);
      pen.fillCircle(48, 48, 40);
      pen.fillStyle(0xffffff, 1);
      pen.fillCircle(34, 38, 10);
      pen.fillCircle(62, 38, 10);
      pen.fillStyle(0x24501a, 1);
      pen.fillCircle(36, 40, 5);
      pen.fillCircle(64, 40, 5);
    });
  }

  stamp(scene, gloopModFrame('sneaky'), 32, 32, (pen) => {
    pen.fillStyle(0xffffff, 0.9);
    pen.fillCircle(16, 16, 4);
  });
  stamp(scene, gloopModFrame('bouncy'), 40, 24, (pen) => {
    pen.lineStyle(4, 0x6d4c41, 1);
    pen.beginPath();
    pen.moveTo(2, 18);
    pen.lineTo(10, 6);
    pen.lineTo(18, 18);
    pen.lineTo(26, 6);
    pen.lineTo(38, 18);
    pen.strokePath();
  });
  for (const size of ['small', 'medium', 'large'] as const) {
    stamp(scene, gloopModFrame(`helmet_${size}`), 64, 24, (pen) => {
      pen.fillStyle(0x90a4ae, 1);
      pen.fillRoundedRect(4, 4, 56, 16, 8);
      pen.lineStyle(3, 0x455a64, 1);
      pen.strokeRoundedRect(4, 4, 56, 16, 8);
    });
  }

  stamp(scene, projectileFrame('acorn', 0), 32, 32, (pen) => {
    pen.fillStyle(0x8d6e63, 1);
    pen.fillCircle(16, 16, 12);
  });
  stamp(scene, projectileFrame('quill', 0), 32, 32, (pen) => {
    pen.lineStyle(4, 0xd7ccc8, 1);
    pen.beginPath();
    pen.moveTo(4, 28);
    pen.lineTo(28, 4);
    pen.strokePath();
  });
  stamp(scene, projectileFrame('clap', 0), 48, 48, (pen) => {
    pen.fillStyle(0xfff59d, 0.85);
    pen.fillCircle(24, 24, 18);
  });
  stamp(scene, projectileFrame('chill_ring', 0), 48, 48, (pen) => {
    pen.lineStyle(6, 0x81d4fa, 1);
    pen.strokeCircle(24, 24, 16);
  });
  stamp(scene, projectileFrame('honey', 0), 32, 32, (pen) => {
    pen.fillStyle(0xffc107, 1);
    pen.fillCircle(16, 16, 12);
  });

  CONFETTI.forEach((color, index) => {
    stamp(scene, confettiFrame(index), 16, 16, (pen) => {
      pen.fillStyle(color, 1);
      pen.fillCircle(8, 8, 6);
    });
  });
}

/** A bold initial, drawn with blocks so the picture does not need a font texture. */
function drawLetter(pen: Phaser.GameObjects.Graphics, letter: string): void {
  pen.fillStyle(0xffffff, 1);
  const shapes: Record<string, number[][]> = {
    A: [[28, 22, 40, 12], [24, 40, 14, 10], [58, 40, 14, 10], [30, 48, 36, 8]],
    P: [[26, 22, 14, 52], [40, 22, 26, 22]],
    T: [[24, 22, 48, 12], [41, 34, 14, 40]],
    S: [[28, 22, 40, 12], [28, 40, 40, 10], [28, 58, 40, 12]],
    B: [[26, 22, 14, 52], [40, 22, 24, 18], [40, 48, 24, 18]],
    H: [[26, 22, 12, 52], [58, 22, 12, 52], [38, 42, 20, 10]],
    Q: [[30, 22, 36, 44], [48, 52, 16, 12]],
  };
  const blocks = shapes[letter] ?? [[40, 36, 16, 24]];
  for (const [x, y, w, h] of blocks) pen.fillRect(x, y, w, h);
}
