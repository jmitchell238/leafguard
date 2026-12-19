import Phaser from 'phaser';
import { bindView, overlayZoom, zoomedView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';
import { gameSave } from '../../save/device';
import { defaultSave, type SaveData } from '../../save/types';
import { menuButton } from '../ui/menu';

/** Grown-up corner. Reset needs a long hold and keeps the sound settings. */
export class ParentScene extends Phaser.Scene {
  private holdStart = 0;
  private cleared = false;

  constructor() {
    super({ key: 'Parent', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    this.events.once('shutdown', () => {
      if (this.scene.isActive('Title')) this.scene.get('Title').input.enabled = true;
    });
    // The button's hit object eats the event, so watch the scene pointer too.
    this.input.on('pointerup', () => {
      this.holdStart = 0;
    });
    bindView(this, {
      zoom: (ctx) => overlayZoom(ctx, 900),
      rebuild: (ctx) => this.build(ctx),
    });
  }

  private build(ctx: ViewContext): void {
    // The dim covers the whole screen; the panel stays on the middle of the safe area.
    const seen = zoomedView(ctx.view, overlayZoom(ctx, 900));
    this.holdStart = 0;
    const dim = this.add.rectangle(800, 600, seen.width + 8, seen.height + 8, 0x143018, 0.72);
    dim.setInteractive({ useHandCursor: false });
    const panel = this.add.graphics();
    panel.fillStyle(0xfff8e8, 1);
    panel.fillRoundedRect(280, 140, 1040, 900, 36);

    const reset = menuButton(this, 460, 240, 680, 160, 0xe53935, () => {
      this.holdStart = this.time.now;
    });
    reset.on('pointerup', () => {
      this.holdStart = 0;
    });

    this.add.text(800, 560, `Leafguard ${__APP_VERSION__}`, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '36px',
      color: '#24501a',
    }).setOrigin(0.5);
    this.add.text(800, 640, 'Pictures and sounds made for this game.\nNo ads. No purchases.', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '32px',
      color: '#24501a',
      align: 'center',
    }).setOrigin(0.5);

    const back = menuButton(this, 700, 860, 200, 120, 0x6d4c41, () => this.close());
    const pen = this.add.graphics();
    pen.lineStyle(10, 0xffffff, 1);
    pen.beginPath();
    pen.moveTo(60, 36);
    pen.lineTo(140, 84);
    pen.moveTo(140, 36);
    pen.lineTo(60, 84);
    pen.strokePath();
    back.add(pen);
  }

  update(): void {
    if (this.holdStart === 0 || this.cleared) return;
    if (this.time.now - this.holdStart < 3000) return;
    this.cleared = true;
    this.holdStart = 0;
    const current = this.registry.get('save') as SaveData | undefined;
    const next: SaveData = current
      ? { ...current, stars: {}, best: {}, autosave: null }
      : defaultSave();
    this.registry.set('save', next);
    void gameSave().then((store) => store.save(next, 'progress cleared by parent'));
  }

  private close(): void {
    this.scene.stop();
  }
}
