import Phaser from 'phaser';
import type { ViewRect } from '../view/viewport';
import { lifeCounts } from './titleLayout';

const LEAF = 'title_leaf';
const BUTTERFLY = 'title_butterfly';
const LEAF_COLORS = [0x7cb342, 0x9ccc65, 0xc0ca33, 0xffb74d];
const WING_COLORS = [0xff8a65, 0x64b5f6, 0xba68c8];

/** Two tiny textures, drawn once and shared by every leaf and butterfly. */
function makeTextures(scene: Phaser.Scene): void {
  if (!scene.textures.exists(LEAF)) {
    const pen = scene.make.graphics({}, false);
    pen.fillStyle(0xffffff, 1);
    pen.fillEllipse(30, 18, 60, 34);
    pen.lineStyle(3, 0xb0b0b0, 1);
    pen.lineBetween(4, 18, 56, 18);
    pen.generateTexture(LEAF, 60, 36);
    pen.destroy();
  }
  if (!scene.textures.exists(BUTTERFLY)) {
    const pen = scene.make.graphics({}, false);
    pen.fillStyle(0xffffff, 1);
    pen.fillEllipse(18, 18, 34, 40);
    pen.fillEllipse(54, 18, 34, 40);
    pen.fillEllipse(20, 46, 22, 26);
    pen.fillEllipse(52, 46, 22, 26);
    pen.fillStyle(0x4a2a12, 1);
    pen.fillRoundedRect(33, 8, 6, 52, 3);
    pen.generateTexture(BUTTERFLY, 72, 64);
    pen.destroy();
  }
}

/**
 * Drifting leaves and fluttering butterflies. Everything is made once and moved by looping tweens, so nothing
 * is allocated per frame. Randomness is for looks only. Sparkles at 0 draws nothing.
 */
export function addTitleLife(scene: Phaser.Scene, view: ViewRect, effects: number): void {
  const counts = lifeCounts(effects);
  if (counts.leaves + counts.butterflies === 0) return;
  makeTextures(scene);

  for (let n = 0; n < counts.leaves; n++) {
    const x = Phaser.Math.Between(view.left, view.right);
    const size = Phaser.Math.FloatBetween(0.55, 0.9);
    const leaf = scene.add
      .image(x, view.top - 60, LEAF)
      .setTint(LEAF_COLORS[n % LEAF_COLORS.length]!)
      .setScale(size)
      .setAlpha(0.9);
    const fall = Phaser.Math.Between(9000, 15000);
    scene.tweens.add({
      targets: leaf,
      y: view.bottom + 60,
      duration: fall,
      delay: Phaser.Math.Between(0, 8000),
      repeat: -1,
    });
    scene.tweens.add({
      targets: leaf,
      x: x + Phaser.Math.Between(-140, 140),
      duration: Phaser.Math.Between(1800, 2800),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    scene.tweens.add({
      targets: leaf,
      angle: { from: -50, to: 50 },
      duration: Phaser.Math.Between(1400, 2200),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  for (let n = 0; n < counts.butterflies; n++) {
    const x = Phaser.Math.Between(view.left + 200, view.right - 200);
    const y = Phaser.Math.Between(view.top + 300, view.bottom - 450);
    const fly = scene.add.image(x, y, BUTTERFLY).setTint(WING_COLORS[n % WING_COLORS.length]!).setScale(0.75);
    scene.tweens.add({ targets: fly, scaleX: 0.25, duration: 160, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    scene.tweens.add({
      targets: fly,
      x: x + Phaser.Math.Between(-260, 260),
      duration: Phaser.Math.Between(2600, 4000),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    scene.tweens.add({
      targets: fly,
      y: y + Phaser.Math.Between(-130, 130),
      duration: Phaser.Math.Between(1700, 2600),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
