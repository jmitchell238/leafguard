import type Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { speak } from '../../audio/speech';
import { powerupsData } from '../../data/powerups';
import type { Backpack } from '../../save/powerups';
import type { ViewRect } from '../view/viewport';
import { powerupKey } from './icons';
import { inkText, slice } from './menu';
import { powerupRow } from './titleLayout';

/** The backpack button picture, drawn on a wooden plate. Returns the hit area's world centre unchanged. */
export function backpackButton(scene: Phaser.Scene, x: number, y: number, size: number, onTap: () => void): void {
  slice(scene, 'frame', x - size / 2, y - size / 2, size, size);
  scene.add.image(x, y, powerupKey('backpack')).setDisplaySize(size * 0.78, size * 0.78);
  const hit = scene.add.rectangle(x, y, size, size, 0xffffff, 0.001);
  hit.setInteractive({ useHandCursor: false });
  hit.on('pointerdown', () => {
    audioBus.play('tap');
    onTap();
  });
}

/**
 * A read-only look inside the backpack: the five pictures with count badges. Tapping a picture says its name;
 * tapping anywhere else closes it.
 */
export function openBackpackPeek(scene: Phaser.Scene, view: ViewRect, backpack: Backpack, onClose: () => void): void {
  const D = 40;
  const mid = { x: (view.left + view.right) / 2, y: (view.top + view.bottom) / 2 };
  const parts: Phaser.GameObjects.GameObject[] = [];
  const dim = scene.add.rectangle(mid.x, mid.y, view.width + 8, view.height + 8, 0x2a1a0a, 0.72).setDepth(D);
  dim.setInteractive({ useHandCursor: false });
  parts.push(dim);
  const slots = powerupRow(view, powerupsData.items.length);
  powerupsData.items.forEach((item, n) => {
    const slot = slots[n]!;
    const have = backpack[item.id] ?? 0;
    const plate = slice(scene, 'frame', slot.x - slot.size / 2, slot.y - slot.size / 2, slot.size, slot.size).setDepth(D + 1);
    const icon = scene.add
      .image(slot.x, slot.y, powerupKey(item.id))
      .setDisplaySize(slot.size * 0.75, slot.size * 0.75)
      .setDepth(D + 2);
    const dot = scene.add.circle(slot.x + slot.size / 2 - 14, slot.y + slot.size / 2 - 14, 30, 0xfff3d0).setStrokeStyle(5, 0x4a2a12).setDepth(D + 3);
    const count = scene.add.text(dot.x, dot.y + 2, String(have), inkText(36)).setOrigin(0.5).setDepth(D + 4);
    if (have === 0) {
      icon.setTint(0x777777);
      plate.setAlpha(0.6);
    }
    const hit = scene.add.rectangle(slot.x, slot.y, slot.size, slot.size, 0xffffff, 0.001).setDepth(D + 5);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => {
      audioBus.play('tap');
      speak(item.name);
    });
    parts.push(plate, icon, dot, count, hit);
  });
  dim.once('pointerdown', () => {
    for (const part of parts) part.destroy();
    onClose();
  });
}
