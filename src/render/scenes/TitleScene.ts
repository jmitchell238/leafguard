import Phaser from 'phaser';
import { friendFrame, sceneryFrame } from '../art';
import { menuButton } from '../ui/menu';
import { goHub } from '../../platform/hub';
import type { SaveData } from '../../save/types';

/** The front door: play, continue, settings, home, and the parent corner. */
export class TitleScene extends Phaser.Scene {
  private holdStart = 0;

  constructor() {
    super('Title');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#CDE8B0');
    this.add.image(430, 520, sceneryFrame('treehouse')).setDisplaySize(360, 360);
    const friend = this.add.image(760, 640, friendFrame('acorn_squirrel', 'base', 'idle', 0)).setDisplaySize(180, 180);
    this.tweens.add({ targets: friend, y: 610, duration: 700, yoyo: true, repeat: -1 });

    const play = menuButton(this, 980, 280, 420, 200, 0x43a047, () => {
      this.scene.start('Map');
    });
    this.drawTriangle(play, 120, 100);
    play.add(this.word('Play', 250, 100, '#ffffff'));

    this.drawContinue();

    menuButton(this, 40, 1040, 140, 120, 0x6d4c41, () => goHub()).add(
      this.houseIcon(),
    );
    menuButton(this, 1420, 1040, 140, 120, 0xfff8e8, () => this.openSettings()).add(
      this.gearIcon(),
    );

    const corner = this.add.rectangle(1545, 55, 110, 110, 0xffffff, 0.001);
    corner.setInteractive({ useHandCursor: false });
    corner.on('pointerdown', () => {
      this.holdStart = this.time.now;
    });
    corner.on('pointerup', () => {
      this.holdStart = 0;
    });
    corner.on('pointerout', () => {
      this.holdStart = 0;
    });
  }

  update(): void {
    if (this.holdStart === 0) return;
    if (this.time.now - this.holdStart >= 2000) {
      this.holdStart = 0;
      this.input.enabled = false;
      this.scene.launch('Parent');
    }
  }

  private drawContinue(): void {
    const save = this.registry.get('save') as SaveData | undefined;
    if (!save?.autosave) return;
    const root = menuButton(this, 980, 520, 420, 160, 0x1565c0, () => {
      const latest = this.registry.get('save') as SaveData | undefined;
      const autosave = latest?.autosave;
      if (!autosave) return;
      this.registry.set('run', {
        mapId: autosave.mapId,
        difficultyId: autosave.difficultyId,
        autosave,
      });
      this.scene.start('Game');
    });
    const pen = this.add.graphics();
    pen.fillStyle(0xffffff, 1);
    pen.fillTriangle(40, 50, 40, 110, 100, 80);
    pen.fillCircle(150, 80, 16);
    root.add(pen);
    root.add(this.word('Continue', 270, 80, '#ffffff'));
  }

  private openSettings(): void {
    if (this.scene.isActive('Settings')) return;
    this.input.enabled = false;
    this.scene.launch('Settings');
  }

  private word(label: string, x: number, y: number, color: string): Phaser.GameObjects.Text {
    return this.add.text(x, y, label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '42px',
      color,
    }).setOrigin(0, 0.5);
  }

  private drawTriangle(root: Phaser.GameObjects.Container, x: number, y: number): void {
    const pen = this.add.graphics();
    pen.fillStyle(0xffffff, 1);
    pen.fillTriangle(x - 30, y - 40, x - 30, y + 40, x + 40, y);
    root.add(pen);
  }

  private houseIcon(): Phaser.GameObjects.Graphics {
    const pen = this.add.graphics();
    pen.fillStyle(0xfff8e8, 1);
    pen.fillTriangle(70, 20, 24, 58, 116, 58);
    pen.fillRect(36, 58, 68, 42);
    return pen;
  }

  private gearIcon(): Phaser.GameObjects.Graphics {
    const pen = this.add.graphics();
    pen.fillStyle(0x2e7d32, 1);
    pen.fillCircle(70, 60, 16);
    for (let n = 0; n < 6; n++) {
      const angle = (n / 6) * Math.PI * 2;
      pen.fillCircle(70 + Math.cos(angle) * 28, 60 + Math.sin(angle) * 28, 8);
    }
    return pen;
  }
}
