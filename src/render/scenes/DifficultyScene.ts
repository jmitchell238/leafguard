import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { drawStar, menuButton } from '../ui/menu';
import type { SaveData } from '../../save/types';

/** Easy or Normal, then the meadow starts. */
export class DifficultyScene extends Phaser.Scene {
  constructor() {
    super('Difficulty');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#CDE8B0');
    const data = loadGameData();
    this.face('easy', 180, 0x43a047, true, data.difficulties.find((entry) => entry.id === 'easy')?.lives ?? 200);
    this.face('normal', 860, 0xef6c00, false, data.difficulties.find((entry) => entry.id === 'normal')?.lives ?? 150);
    const back = menuButton(this, 40, 1040, 160, 120, 0xe53935, () => this.scene.start('Map'));
    const pen = this.add.graphics();
    pen.lineStyle(10, 0xffffff, 1);
    pen.beginPath();
    pen.moveTo(50, 36);
    pen.lineTo(110, 84);
    pen.moveTo(110, 36);
    pen.lineTo(50, 84);
    pen.strokePath();
    back.add(pen);
  }

  private face(id: 'easy' | 'normal', x: number, color: number, happy: boolean, hearts: number): void {
    const card = menuButton(this, x, 260, 520, 460, color, () => {
      const mapId = (this.registry.get('mapId') as string | undefined) ?? 'meadow';
      this.registry.set('run', { mapId, difficultyId: id, autosave: null });
      this.scene.start('Game');
    });
    const face = this.add.graphics();
    face.fillStyle(0xfff8e8, 1);
    face.fillCircle(260, 150, 70);
    face.fillStyle(0x24501a, 1);
    face.fillCircle(230, 130, 10);
    face.fillCircle(290, 130, 10);
    face.lineStyle(8, 0x24501a, 1);
    if (happy) face.strokeCircle(260, 175, 24);
    else {
      face.beginPath();
      face.moveTo(230, 185);
      face.lineTo(290, 175);
      face.strokePath();
    }
    card.add(face);
    card.add(
      this.add.text(260, 48, id === 'easy' ? 'Easy' : 'Normal', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '48px',
        color: '#ffffff',
      }).setOrigin(0.5),
    );
    const save = this.registry.get('save') as SaveData | undefined;
    const flags = save?.stars.meadow;
    const earned = id === 'easy' ? Boolean(flags?.easy) : Boolean(flags?.normal);
    const star = this.add.graphics();
    if (earned) drawStar(star, 260, 280, 28, 0xf4c430);
    card.add(star);
    const lives = this.add.text(260, 360, String(hearts), {
      fontFamily: 'Arial, sans-serif',
      fontSize: '48px',
      color: '#ffffff',
    }).setOrigin(0.5);
    card.add(lives);
  }
}
