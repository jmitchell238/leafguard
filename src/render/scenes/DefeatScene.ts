import Phaser from 'phaser';
import { goTitle, releasePlayInput, startRun } from '../flow';
import { menuButton } from '../ui/menu';
import type { World } from '../../sim/world';

/** Oh no. Try the same round, start over, or go home. */
export class DefeatScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Defeat', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    const dim = this.add.rectangle(800, 600, 1600, 1200, 0x143018, 0.45);
    dim.setInteractive({ useHandCursor: false });
    const panel = this.add.graphics();
    panel.fillStyle(0xfff8e8, 1);
    panel.fillRoundedRect(360, 200, 880, 760, 36);

    menuButton(this, 500, 320, 600, 160, 0x43a047, () => this.tryAgain());
    menuButton(this, 500, 510, 600, 140, 0xfff8e8, () => this.startOver());
    menuButton(this, 500, 680, 600, 140, 0x6d4c41, () => goTitle(this));
    this.events.once('shutdown', () => releasePlayInput(this));
  }

  private tryAgain(): void {
    const world = this.registry.get('world') as World | undefined;
    world?.tryRoundAgain();
    if (this.scene.isActive('Hud')) this.scene.get('Hud').input.enabled = true;
    this.scene.stop();
  }

  private startOver(): void {
    const world = this.registry.get('world') as World | undefined;
    startRun(this, {
      mapId: world?.map.id ?? 'meadow',
      difficultyId: world?.difficultyId ?? 'easy',
      autosave: null,
    });
  }
}
