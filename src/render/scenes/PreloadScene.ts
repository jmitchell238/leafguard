import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { gameSave } from '../../save/device';
import { fitSaveToLevels } from '../../save/migrate';
import { defaultSave, type SaveData } from '../../save/types';
import { generatePlaceholders } from '../placeholders';
import { bindView } from '../view/viewport';
import { GLYPHS, HAND_KEY, HUD_ART, glyphKey } from '../ui/icons';

/** Packed pictures. Each frame is copied onto its own key so the views can keep asking art.ts for a key. */
const ATLASES = ['friends', 'gloops', 'fx', 'scenery', 'kit', 'kit_autumn', 'kit_pond', 'kit_snow'] as const;

/** Loads the painted pictures, fills any missing keys, then opens the meadow. */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  init(): void {
    bindView(this);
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
    this.load.image('ui/title_wide', `${base}assets/ui/title_wide.jpg`);
    this.load.image('ui/btn_play', `${base}assets/ui/btn_play.png`);
    this.load.image('ui/btn_continue', `${base}assets/ui/btn_continue.png`);
    this.load.image('ui/btn_home', `${base}assets/ui/btn_home.png`);
    this.load.image('ui/btn_settings', `${base}assets/ui/btn_settings.png`);
    this.load.image('ui/btn_easy', `${base}assets/ui/btn_easy.png`);
    this.load.image('ui/btn_normal', `${base}assets/ui/btn_normal.png`);
    this.load.image('ui/btn_back', `${base}assets/ui/btn_back.png`);
    this.load.image('ui/btn_meadow', `${base}assets/ui/btn_meadow.png`);
    for (const map of loadGameData().maps) {
      this.load.image(`ui/map_${map.id}`, `${base}assets/ui/map_${map.id}.jpg`);
    }
    this.load.image('ui/star_on', `${base}assets/ui/star_on.png`);
    this.load.image('ui/star_off', `${base}assets/ui/star_off.png`);
    this.load.image(HAND_KEY, `${base}assets/ui/icons/hand_point.png`);
    for (const name of GLYPHS) this.load.image(glyphKey(name), `${base}assets/ui/icons/icon_${name}.png`);
    for (const art of Object.values(HUD_ART)) this.load.image(art.key, `${base}assets/ui/hud/${art.file}`);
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
    // After the title opens, so the rotate card only ever holds scenes that stay.
    this.scene.launch('Rotate');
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
      return fitSaveToLevels(await (await gameSave()).load(), loadGameData());
    } catch {
      return defaultSave();
    }
  }
}
