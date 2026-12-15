import Phaser from 'phaser';
import { friendFrame } from '../art';
import { pictureSign } from '../ui/menu';
import { goHub } from '../../platform/hub';
import type { SaveData } from '../../save/types';

/** The front door: a painted meadow, wooden signs, and the parent corner. */
export class TitleScene extends Phaser.Scene {
  private holdStart = 0;

  constructor() {
    super('Title');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#f3d7a4');
    this.add.image(800, 600, 'ui/title_meadow').setDisplaySize(1600, 1200);

    const friend = this.add.image(620, 980, friendFrame('acorn_squirrel', 'base', 'idle', 0)).setDisplaySize(250, 250);
    this.tweens.add({ targets: friend, y: 950, duration: 700, yoyo: true, repeat: -1 });

    pictureSign(this, 1180, 520, 340, 'ui/btn_play', () => {
      this.scene.start('Map');
    });
    this.drawContinue();
    pictureSign(this, 140, 1040, 180, 'ui/btn_home', () => goHub());
    pictureSign(this, 1460, 1040, 180, 'ui/btn_settings', () => this.openSettings());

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
    pictureSign(this, 1180, 820, 200, 'ui/btn_continue', () => {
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
  }

  private openSettings(): void {
    if (this.scene.isActive('Settings')) return;
    this.input.enabled = false;
    this.scene.launch('Settings');
  }
}
