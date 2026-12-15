import Phaser from 'phaser';
import { drawStar, pictureSign } from '../ui/menu';
import { starCount } from '../../platform/hub';
import type { SaveData } from '../../save/types';

/** Sunny Meadow is the only map in this version. Tap the meadow to choose it. */
export class MapSelectScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#f3d7a4');
    this.add.image(800, 600, 'ui/title_meadow').setDisplaySize(1600, 1200);

    const meadow = this.add.rectangle(700, 460, 1200, 760, 0xffffff, 0.001);
    meadow.setInteractive({ useHandCursor: false });
    meadow.on('pointerdown', () => {
      this.registry.set('mapId', 'meadow');
      this.scene.start('Difficulty');
    });

    this.add.text(1080, 420, 'Sunny Meadow', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '54px',
      color: '#6b3e1f',
    }).setOrigin(0.5);

    const save = this.registry.get('save') as SaveData | undefined;
    const earned = starCount(save?.stars.meadow);
    const stars = this.add.graphics();
    for (let n = 0; n < 2; n++) {
      drawStar(stars, 1000 + n * 80, 520, n < earned ? 28 : 18, n < earned ? 0xf4c430 : 0xc4a574);
    }

    const back = pictureSign(this, 140, 1040, 180, 'ui/btn_back', () => this.scene.start('Title'));
    back.setFlipX(true);
  }
}
