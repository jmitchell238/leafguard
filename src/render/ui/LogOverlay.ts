import type Phaser from 'phaser';
import { log } from '../../platform/log';
import { audioBus } from '../../audio/audio';
import type { ViewRect } from '../view/viewport';
import { roundButton, woodText } from './menu';
import { backupTool, restoreTool, shareLogTool } from './LogTools';

/**
 * Held for three seconds on the version tag: a small card with a big "Share log" button (an envelope with a plane),
 * the save backup tools, and a way to the Debug menu. Two taps from the title to a mailed log.
 */
export function openLogOverlay(scene: Phaser.Scene, view: ViewRect, openDebug: () => void): void {
  const x = (view.left + view.right) / 2;
  const y = (view.top + view.bottom) / 2;
  log('tap', 'log overlay opened (version tag held)');
  const layer = scene.add.container(0, 0).setDepth(5000);
  const dim = scene.add.rectangle(x, y, 4000, 3000, 0x143018, 0.7);
  dim.setInteractive({ useHandCursor: false });
  const card = scene.add.rectangle(x, y, 1040, 820, 0xfff8e8).setStrokeStyle(10, 0x6d4c41);
  const title = scene.add.text(x, y - 330, 'Grown-up tools', woodText(56)).setOrigin(0.5);
  const status = scene.add.text(x, y - 250, ' ', woodText(36)).setOrigin(0.5);
  const say = (text: string): void => {
    if (status.active) status.setText(text);
  };
  layer.add([dim, card, title, status]);

  const button = (cx: number, cy: number, w: number, h: number, label: string, size: number, on: 'pointerdown' | 'pointerup', run: () => void): Phaser.GameObjects.Graphics => {
    const pen = scene.add.graphics();
    pen.fillStyle(0x6d4c41, 1);
    pen.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 30);
    const text = scene.add.text(cx + (label === 'Share log' ? 60 : 0), cy, label, woodText(size)).setOrigin(0.5);
    const hit = scene.add.rectangle(cx, cy, w, h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on(on, () => {
      audioBus.play('tap');
      run();
    });
    layer.add([pen, text, hit]);
    return pen;
  };

  // The big one: a paper plane over an envelope, then the words.
  button(x, y - 110, 900, 230, 'Share log', 84, 'pointerup', () => void shareLogTool(say));
  const art = scene.add.graphics();
  const ex = x - 330;
  const ey = y - 110;
  art.fillStyle(0xfff8e8, 1);
  art.fillRoundedRect(ex - 90, ey - 55, 180, 120, 14);
  art.lineStyle(8, 0x6d4c41, 1);
  art.strokeRoundedRect(ex - 90, ey - 55, 180, 120, 14);
  art.beginPath();
  art.moveTo(ex - 90, ey - 50);
  art.lineTo(ex, ey + 25);
  art.lineTo(ex + 90, ey - 50);
  art.strokePath();
  art.fillStyle(0x42a5f5, 1);
  art.fillTriangle(ex + 20, ey - 100, ex + 120, ey - 70, ex + 50, ey - 40);
  art.fillStyle(0x1e88e5, 1);
  art.fillTriangle(ex + 20, ey - 100, ex + 50, ey - 40, ex + 38, ey - 62);
  layer.add(art);

  button(x - 230, y + 70, 440, 150, 'Back up save', 44, 'pointerup', () => void backupTool(say));
  button(x + 230, y + 70, 440, 150, 'Restore save', 44, 'pointerup', () => restoreTool(scene, { x, y }, say, () => scene.scene.restart()));
  button(x, y + 250, 900, 150, 'Debug menu', 56, 'pointerdown', () => {
    layer.destroy();
    openDebug();
  });
  const close = roundButton(scene, x + 470, y - 380, 120, 'cross', () => {
    log('tap', 'log overlay closed');
    layer.destroy();
  });
  layer.add(close.root);
}
