import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { USE_PLACEHOLDERS } from '../art';
import { generatePlaceholders } from '../placeholders';

/** Fills the picture keys, then opens the meadow. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  create(): void {
    if (USE_PLACEHOLDERS) generatePlaceholders(this, loadGameData());
    this.scene.start('Game');
  }
}
