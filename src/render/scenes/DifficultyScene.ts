import Phaser from 'phaser';
import { log } from '../../platform/log';
import { audioBus } from '../../audio/audio';
import { loadGameData } from '../../data/load';
import { drawBackdrop } from '../ui/backdrop';
import { pictureSign } from '../ui/menu';
import { bindView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';
import type { SaveData } from '../../save/types';

/** Easy or Normal, then the meadow starts. */
export class DifficultyScene extends Phaser.Scene {
  constructor() {
    super('Difficulty');
  }

  create(): void {
    audioBus.setTrack('menu');
    this.cameras.main.setBackgroundColor('#f3d7a4');
    bindView(this, { rebuild: (ctx) => this.build(ctx) });
  }

  private build(ctx: ViewContext): void {
    const { view } = ctx;
    const backdrop = drawBackdrop(this, view);
    const f = backdrop.signScale;
    const data = loadGameData();
    this.choice('easy', backdrop.signX, 260, 300 * f, 'ui/btn_easy', data.difficulties.find((entry) => entry.id === 'easy')?.lives ?? 200);
    this.choice('normal', backdrop.signX, 720, 200 * f, 'ui/btn_normal', data.difficulties.find((entry) => entry.id === 'normal')?.lives ?? 150);
    const back = pictureSign(this, view.left + 140, view.bottom - 160, 180, 'ui/btn_back', () => this.scene.start('Map'));
  }

  private choice(id: 'easy' | 'normal', x: number, y: number, height: number, key: string, hearts: number): void {
    pictureSign(this, x, y, height, key, () => {
      const mapId = (this.registry.get('mapId') as string | undefined) ?? 'meadow';
      log('tap', 'Difficulty chosen', { map: mapId, difficulty: id });
      this.registry.set('run', { mapId, difficultyId: id, autosave: null });
      this.scene.start('Game');
    });
    const save = this.registry.get('save') as SaveData | undefined;
    const flags = save?.stars[(this.registry.get('mapId') as string | undefined) ?? 'meadow'];
    const earned = id === 'easy' ? Boolean(flags?.easy) : Boolean(flags?.normal);
    // Hearts plate and star sit under the sign, so nothing covers the treehouse.
    const px = x - 70;
    const plateY = y + height / 2 + 24;
    const plate = this.add.graphics();
    plate.fillStyle(0xfff8e8, 1);
    plate.fillRoundedRect(px - 110, plateY, 220, 90, 28);
    plate.lineStyle(4, 0x6b3e1f, 1);
    plate.strokeRoundedRect(px - 110, plateY, 220, 90, 28);
    const heart = this.add.graphics();
    const hx = px - 98;
    const hy = plateY + 8;
    heart.fillStyle(0xe53935, 1);
    heart.fillCircle(hx + 28, hy + 28, 16);
    heart.fillCircle(hx + 52, hy + 28, 16);
    heart.fillTriangle(hx + 14, hy + 34, hx + 66, hy + 34, hx + 40, hy + 68);
    this.add.text(px + 92, plateY + 45, String(hearts), {
      fontFamily: 'Arial, sans-serif',
      fontSize: '48px',
      color: '#24501a',
    }).setOrigin(1, 0.5);
    this.add.image(px + 190, plateY + 45, earned ? 'ui/star_on' : 'ui/star_off').setDisplaySize(110, 110);
  }
}
