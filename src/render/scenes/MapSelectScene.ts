import Phaser from 'phaser';
import { sceneryFrame } from '../art';
import { drawStar, menuButton } from '../ui/menu';
import { starCount } from '../../platform/hub';
import type { SaveData } from '../../save/types';

/** Sunny Meadow is the only map in this version. */
export class MapSelectScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#CDE8B0');
    const card = menuButton(this, 480, 280, 640, 420, 0xfff8e8, () => {
      this.registry.set('mapId', 'meadow');
      this.scene.start('Difficulty');
    });
    const picture = this.add.image(200, 180, sceneryFrame('treehouse')).setDisplaySize(220, 220);
    card.add(picture);
    const name = this.add.text(340, 150, 'Sunny Meadow', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '42px',
      color: '#24501a',
    });
    card.add(name);
    const save = this.registry.get('save') as SaveData | undefined;
    const earned = starCount(save?.stars.meadow);
    const stars = this.add.graphics();
    for (let n = 0; n < 2; n++) {
      drawStar(stars, 380 + n * 70, 280, n < earned ? 24 : 16, n < earned ? 0xf4c430 : 0xd7ccc8);
    }
    card.add(stars);

    const back = menuButton(this, 40, 1040, 160, 120, 0xe53935, () => this.scene.start('Title'));
    this.cross(back);
  }

  private cross(root: Phaser.GameObjects.Container): void {
    const pen = this.add.graphics();
    pen.lineStyle(10, 0xffffff, 1);
    pen.beginPath();
    pen.moveTo(50, 36);
    pen.lineTo(110, 84);
    pen.moveTo(110, 36);
    pen.lineTo(50, 84);
    pen.strokePath();
    root.add(pen);
  }
}
