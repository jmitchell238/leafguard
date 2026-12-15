import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { drawStar, pictureSign } from '../ui/menu';
import type { SaveData } from '../../save/types';

/** Easy or Normal, then the meadow starts. */
export class DifficultyScene extends Phaser.Scene {
  constructor() {
    super('Difficulty');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#f3d7a4');
    this.add.image(800, 600, 'ui/title_meadow').setDisplaySize(1600, 1200);
    const data = loadGameData();
    this.choice('easy', 430, 520, 380, 'ui/btn_easy', data.difficulties.find((entry) => entry.id === 'easy')?.lives ?? 200);
    this.choice('normal', 1160, 560, 250, 'ui/btn_normal', data.difficulties.find((entry) => entry.id === 'normal')?.lives ?? 150);
    const back = pictureSign(this, 140, 1040, 180, 'ui/btn_back', () => this.scene.start('Map'));
    back.setFlipX(true);
  }

  private choice(id: 'easy' | 'normal', x: number, y: number, height: number, key: string, hearts: number): void {
    pictureSign(this, x, y, height, key, () => {
      const mapId = (this.registry.get('mapId') as string | undefined) ?? 'meadow';
      this.registry.set('run', { mapId, difficultyId: id, autosave: null });
      this.scene.start('Game');
    });
    const save = this.registry.get('save') as SaveData | undefined;
    const flags = save?.stars.meadow;
    const earned = id === 'easy' ? Boolean(flags?.easy) : Boolean(flags?.normal);
    if (earned) {
      const star = this.add.graphics();
      drawStar(star, x, y - height / 2 - 36, 26, 0xf4c430);
    }
    this.add.text(x, y + height / 2 + 36, String(hearts), {
      fontFamily: 'Arial, sans-serif',
      fontSize: '42px',
      color: '#6b3e1f',
    }).setOrigin(0.5);
  }
}
