import type Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { canAddPlayer, type Player, type Profiles } from '../../save/profiles';
import { friendFrame } from '../art';
import { glyphKey } from './icons';
import { slice } from './menu';
import { pickerFaceSize, pickerSlots, PLAYER_BUTTON } from './titleLayout';
import type { ViewRect } from '../view/viewport';

function ringColor(hex: string): number {
  return Number.parseInt(hex.slice(1), 16);
}

/** A round animal face with a colored ring, centred on (x, y). No words. */
export function drawFace(scene: Phaser.Scene, x: number, y: number, size: number, player: Player, depth = 0): Phaser.GameObjects.GameObject[] {
  const ring = scene.add.circle(x, y, size / 2, 0xfff3d0).setStrokeStyle(Math.max(8, size * 0.07), ringColor(player.color)).setDepth(depth);
  const frame = friendFrame(player.animal, 'base', 'idle', 0);
  const face = scene.add.image(x, y, frame).setDisplaySize(size * 0.8, size * 0.8).setDepth(depth + 1);
  return [ring, face];
}

/** The small round face button on the title screen. */
export function playerButton(scene: Phaser.Scene, x: number, y: number, player: Player, onTap: () => void): void {
  drawFace(scene, x, y, PLAYER_BUTTON, player);
  const hit = scene.add.rectangle(x, y, PLAYER_BUTTON, PLAYER_BUTTON, 0xffffff, 0.001);
  hit.setInteractive({ useHandCursor: false });
  hit.on('pointerdown', () => {
    audioBus.play('tap');
    onTap();
  });
}

/**
 * The picker: a big face for each player and a "+" while there is room. Tapping a face chooses it;
 * tapping the dim background closes it.
 */
export function openPlayerPicker(
  scene: Phaser.Scene,
  view: ViewRect,
  profiles: Profiles,
  onChoose: (id: string) => void,
  onAdd: () => void,
  onClose: () => void,
): void {
  const D = 60;
  const mid = { x: (view.left + view.right) / 2, y: (view.top + view.bottom) / 2 };
  const parts: Phaser.GameObjects.GameObject[] = [];
  const dim = scene.add.rectangle(mid.x, mid.y, view.width + 8, view.height + 8, 0x2a1a0a, 0.72).setDepth(D);
  dim.setInteractive({ useHandCursor: false });
  parts.push(dim);
  const adding = canAddPlayer(profiles);
  const slots = pickerSlots(view, profiles.players.length, adding);
  const size = pickerFaceSize(view, slots.length);
  const close = (): void => {
    for (const part of parts) part.destroy();
    onClose();
  };
  profiles.players.forEach((player, n) => {
    const at = slots[n]!;
    const here = player.id === profiles.current;
    const plate = slice(scene, 'frame', at.x - size / 2 - 22, at.y - size / 2 - 22, size + 44, size + 44).setDepth(D + 1);
    if (!here) plate.setAlpha(0.8);
    parts.push(plate, ...drawFace(scene, at.x, at.y, size, player, D + 2));
    if (here) {
      const check = scene.add.image(at.x + size / 2 - 10, at.y + size / 2 - 10, glyphKey('check')).setDisplaySize(70, 70).setDepth(D + 4);
      parts.push(check);
    }
    const hit = scene.add.rectangle(at.x, at.y, size + 44, size + 44, 0xffffff, 0.001).setDepth(D + 5);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => {
      audioBus.play('tap');
      close();
      onChoose(player.id);
    });
    parts.push(hit);
  });
  if (adding) {
    const at = slots[slots.length - 1]!;
    const plate = slice(scene, 'frame', at.x - size / 2 - 22, at.y - size / 2 - 22, size + 44, size + 44).setDepth(D + 1).setAlpha(0.8);
    const plus = scene.add.graphics().setDepth(D + 2);
    plus.lineStyle(Math.max(14, size * 0.1), 0xfff3d0, 1);
    plus.lineBetween(at.x - size * 0.22, at.y, at.x + size * 0.22, at.y);
    plus.lineBetween(at.x, at.y - size * 0.22, at.x, at.y + size * 0.22);
    const hit = scene.add.rectangle(at.x, at.y, size + 44, size + 44, 0xffffff, 0.001).setDepth(D + 5);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => {
      audioBus.play('tap');
      close();
      onAdd();
    });
    parts.push(plate, plus, hit);
  }
  dim.once('pointerdown', close);
}
