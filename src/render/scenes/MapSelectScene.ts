import Phaser from 'phaser';
import { pictureSign } from '../ui/menu';
import { starCount } from '../../platform/hub';
import type { SaveData } from '../../save/types';

/** Sunny Meadow is the only map. The wooden sign chooses it. */
export class MapSelectScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#f3d7a4');
    this.add.image(800, 600, 'ui/title_meadow').setDisplaySize(1600, 1200);

    pictureSign(this, 1120, 460, 360, 'ui/btn_meadow', () => this.pick());

    const save = this.registry.get('save') as SaveData | undefined;
    const earned = starCount(save?.stars.meadow);
    for (let n = 0; n < 2; n++) {
      const key = n < earned ? 'ui/star_on' : 'ui/star_off';
      this.add.image(1040 + n * 150, 760, key).setDisplaySize(110, 110);
    }

    const back = pictureSign(this, 140, 1040, 180, 'ui/btn_back', () => this.scene.start('Title'));
    back.setFlipX(true);
  }

  private pick(): void {
    this.registry.set('mapId', 'meadow');
    this.scene.start('Difficulty');
  }
}
