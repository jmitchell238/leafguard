import Phaser from 'phaser';
import { goTitle, startRun } from '../flow';
import { drawStar, menuButton } from '../ui/menu';
import { starCount } from '../../platform/hub';
import type { SaveData } from '../../save/types';
import type { World } from '../../sim/world';

/** The win screen. Stars show up one at a time. */
export class VictoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Victory', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    const dim = this.add.rectangle(800, 600, 1600, 1200, 0x143018, 0.45);
    dim.setInteractive({ useHandCursor: false });
    const panel = this.add.graphics();
    panel.fillStyle(0xfff8e8, 1);
    panel.fillRoundedRect(360, 160, 880, 820, 36);

    const world = this.registry.get('world') as World | undefined;
    const save = this.registry.get('save') as SaveData | undefined;
    const earned = starCount(world ? save?.stars[world.map.id] : undefined);
    for (let n = 0; n < earned; n++) {
      const pen = this.add.graphics();
      drawStar(pen, 680 + n * 140, 420, 50, 0xf4c430);
      pen.setScale(0.2);
      this.tweens.add({ targets: pen, scale: 1, delay: 400 + n * 450, duration: 350 });
    }
    for (let n = 0; n < 12; n++) {
      const bit = this.add.circle(800, 500, 8, [0xf4c430, 0x43a047, 0xef6c00][n % 3] ?? 0xf4c430, 1);
      this.tweens.add({
        targets: bit,
        x: 500 + (n % 6) * 120,
        y: 280 + (n % 4) * 40,
        alpha: 0,
        duration: 900,
        delay: n * 40,
      });
    }

    const again = menuButton(this, 460, 700, 300, 160, 0x43a047, () => this.again());
    this.triangle(again, 150, 80);
    const home = menuButton(this, 840, 700, 300, 160, 0x6d4c41, () => goTitle(this));
    const house = this.add.graphics();
    house.fillStyle(0xfff8e8, 1);
    house.fillTriangle(150, 30, 100, 70, 200, 70);
    house.fillRect(114, 70, 72, 46);
    home.add(house);
  }

  private again(): void {
    const world = this.registry.get('world') as World | undefined;
    startRun(this, {
      mapId: world?.map.id ?? 'meadow',
      difficultyId: world?.difficultyId ?? 'easy',
      autosave: null,
    });
  }

  private triangle(root: Phaser.GameObjects.Container, x: number, y: number): void {
    const pen = this.add.graphics();
    pen.fillStyle(0xffffff, 1);
    pen.fillTriangle(x - 24, y - 32, x - 24, y + 32, x + 32, y);
    root.add(pen);
  }
}
