import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { audioBus } from '../../audio/audio';
import { log, logError, logWarn } from '../../platform/log';
import { gameSave } from '../../save/device';
import { fitSaveToLevels } from '../../save/migrate';
import { defaultProfiles } from '../../save/profiles';
import { defaultSave, type SaveData } from '../../save/types';
import { applySave } from '../applySave';
import { ANIMALS, animalAtlasFiles } from '../anim/animalDefs';
import { promoteAtlas } from '../kitLoad';
import { generatePlaceholders } from '../placeholders';
import { bindView } from '../view/viewport';
import { decorationsData } from '../../data/decorations';
import { powerupsData } from '../../data/powerups';
import { GLYPHS, HAND_KEY, HUD_ART, glyphKey, powerupKey } from '../ui/icons';

/** Packed pictures that load with the game. Each frame gets its own key so the views can keep asking art.ts for a key. The later themes' kits load with their map (kitLoad.ts). */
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
    // The animated friends: one sprite sheet each (about 1 MB), used on the board and in Debug > Animals.
    for (const info of ANIMALS) {
      const files = animalAtlasFiles(base, info);
      this.load.atlas(info.key, files.png, files.json);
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
    for (const id of ['backpack', 'gift', ...powerupsData.items.map((item) => item.id)]) {
      this.load.image(powerupKey(id), `${base}assets/ui/powerups/${id}.png`);
    }
    // Painted decorations load only once they are marked ready; until then the title draws a stand-in.
    for (const def of decorationsData.decorations) {
      if (def.ready) this.load.image(def.art.replace(/\.png$/, ''), `${base}assets/${def.art}`);
    }
    for (const art of Object.values(HUD_ART)) this.load.image(art.key, `${base}assets/ui/hud/${art.file}`);
  }

  async create(): Promise<void> {
    for (const name of ATLASES) promoteAtlas(this, name);
    generatePlaceholders(this, loadGameData());
    const save = await this.readSave();
    applySave(this.registry, save);
    try {
      this.registry.set('profiles', (await gameSave()).profiles());
    } catch {
      this.registry.set('profiles', defaultProfiles());
    }
    audioBus.setTrack('menu');
    this.scene.start('Title');
    // After the title opens, so the rotate card only ever holds scenes that stay.
    this.scene.launch('Rotate');
  }

  private async readSave(): Promise<SaveData> {
    try {
      return fitSaveToLevels(await (await gameSave()).load(), loadGameData());
    } catch {
      return defaultSave();
    }
  }
}
