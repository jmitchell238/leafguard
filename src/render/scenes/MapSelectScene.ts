import Phaser from 'phaser';
import { drawBackdrop } from '../ui/backdrop';
import { pictureSign } from '../ui/menu';
import { bindView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';
import { starCount } from '../../platform/hub';
import type { SaveData } from '../../save/types';

/** Sunny Meadow is the only map. The wooden sign chooses it. */
export class MapSelectScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#f3d7a4');
    bindView(this, { rebuild: (ctx) => this.build(ctx) });
  }

  private build(ctx: ViewContext): void {
    const { view } = ctx;
    const backdrop = drawBackdrop(this, view);
    const f = backdrop.signScale;

    pictureSign(this, backdrop.signX, 460, 360 * f, 'ui/btn_meadow', () => this.pick());

    const save = this.registry.get('save') as SaveData | undefined;
    const earned = starCount(save?.stars.meadow);
    for (let n = 0; n < 2; n++) {
      const key = n < earned ? 'ui/star_on' : 'ui/star_off';
      this.add.image(backdrop.signX - 75 + n * 150, 760, key).setDisplaySize(110, 110);
    }

    const back = pictureSign(this, view.left + 140, view.bottom - 160, 180, 'ui/btn_back', () => this.scene.start('Title'));
    back.setFlipX(true);
  }

  private pick(): void {
    this.registry.set('mapId', 'meadow');
    this.scene.start('Difficulty');
  }
}
