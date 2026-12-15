import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { gameSave } from '../../save/device';
import { defaultSave, type SaveData } from '../../save/types';
import { confettiFrame, friendFrame, gloopFrame, projectileFrame, sceneryFrame } from '../art';
import { generatePlaceholders } from '../placeholders';

/** Painted pictures, keyed the same way a later atlas will be. */
const PAINTED: readonly [string, string][] = [
  [sceneryFrame('grass'), 'grass.png'],
  [sceneryFrame('dirt'), 'dirt.png'],
  [sceneryFrame('road'), 'road.png'],
  [sceneryFrame('tree'), 'tree.png'],
  [sceneryFrame('pond'), 'pond.png'],
  [sceneryFrame('rock'), 'rock.png'],
  [sceneryFrame('treehouse'), 'treehouse.png'],
  [friendFrame('acorn_squirrel', 'base', 'idle', 0), 'squirrel.png'],
  [friendFrame('porcupine_pal', 'base', 'idle', 0), 'porcupine.png'],
  [friendFrame('thunderclap_bear', 'base', 'idle', 0), 'bear.png'],
  [friendFrame('snowball_penguin', 'base', 'idle', 0), 'penguin.png'],
  [friendFrame('honey_bee', 'base', 'idle', 0), 'bee.png'],
  [gloopFrame('berry', 'idle', 0), 'berry.png'],
  [gloopFrame('blueberry', 'idle', 0), 'blueberry.png'],
  [gloopFrame('lime', 'idle', 0), 'lime.png'],
  [gloopFrame('lemon', 'idle', 0), 'lemon.png'],
  [gloopFrame('bubblegum', 'idle', 0), 'bubblegum.png'],
  [gloopFrame('shadow', 'idle', 0), 'shadow.png'],
  [gloopFrame('clay', 'idle', 0), 'clay.png'],
  [gloopFrame('jelly_blimp', 'idle', 0), 'blimp.png'],
  [projectileFrame('acorn', 0), 'acorn.png'],
  [projectileFrame('quill', 0), 'quill.png'],
  [projectileFrame('honey', 0), 'honey.png'],
  [projectileFrame('chill_ring', 0), 'snow.png'],
  [projectileFrame('clap', 0), 'clap.png'],
  [confettiFrame(0), 'confetti.png'],
  [confettiFrame(1), 'confetti.png'],
  [confettiFrame(2), 'confetti.png'],
  [confettiFrame(3), 'confetti.png'],
  [confettiFrame(4), 'confetti.png'],
  [confettiFrame(5), 'confetti.png'],
];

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
    for (const [key, file] of PAINTED) {
      this.load.image(key, `${base}assets/paint/${file}`);
    }
  }

  async create(): Promise<void> {
    generatePlaceholders(this, loadGameData());
    const save = await this.readSave();
    this.registry.set('save', save);
    this.registry.set('settings', save.settings);
    this.registry.set('effectsScale', save.settings.effectsScale);
    this.registry.set('colorBlindRange', save.settings.colorBlindRange);
    this.scene.start('Title');
  }

  private async readSave(): Promise<SaveData> {
    try {
      return await (await gameSave()).load();
    } catch {
      return defaultSave();
    }
  }
}
