import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { gameSave } from '../../save/device';
import { defaultSave, type SaveData } from '../../save/types';
import { generatePlaceholders } from '../placeholders';

/** Packed pictures. Each frame is copied onto its own key so the views can keep asking art.ts for a key. */
const ATLASES = ['friends', 'gloops', 'fx', 'scenery'] as const;

/** Loads the painted pictures, fills any missing keys, then opens the meadow. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload(): void {
    this.add.text(800, 520, 'Loading', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '42px',
      color: '#24501a',
    }).setOrigin(0.5);
    const seeds = this.add.graphics();
    this.load.on('progress', (amount: number) => {
      seeds.clear();
      seeds.fillStyle(0x8d6e63, 1);
      const count = Math.max(1, Math.round(amount * 10));
      for (let n = 0; n < count; n++) seeds.fillCircle(560 + n * 48, 620, 16);
    });
    const base = import.meta.env.BASE_URL;
    for (const name of ATLASES) {
      this.load.atlas(name, `${base}assets/${name}.png`, `${base}assets/${name}.json`);
    }
  }

  async create(): Promise<void> {
    for (const name of ATLASES) this.promote(name);
    generatePlaceholders(this, loadGameData());
    const save = await this.readSave();
    this.registry.set('save', save);
    this.registry.set('settings', save.settings);
    this.registry.set('effectsScale', save.settings.effectsScale);
    this.registry.set('colorBlindRange', save.settings.colorBlindRange);
    this.scene.start('Title');
  }

  /**
   * One texture per frame name, sharing the atlas image.
   * Copying each picture onto its own canvas was large enough to stall startup.
   */
  private promote(atlasKey: string): void {
    if (!this.textures.exists(atlasKey)) return;
    const atlas = this.textures.get(atlasKey);
    const source = atlas.getSourceImage();
    if (!(source instanceof HTMLImageElement) && !(source instanceof HTMLCanvasElement)) return;
    for (const name of atlas.getFrameNames()) {
      if (name === '__BASE' || this.textures.exists(name)) continue;
      const frame = atlas.get(name);
      const texture = this.textures.create(name, source);
      texture?.add('__BASE', 0, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight);
    }
  }

  private async readSave(): Promise<SaveData> {
    try {
      return await (await gameSave()).load();
    } catch {
      return defaultSave();
    }
  }
}
