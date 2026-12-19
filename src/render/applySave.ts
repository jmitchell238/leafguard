import type Phaser from 'phaser';
import { audioBus } from '../audio/audio';
import type { SaveData } from '../save/types';

/** Put a player's save where every scene reads it, and apply its sound and look settings. */
export function applySave(registry: Phaser.Data.DataManager, save: SaveData): void {
  registry.set('save', save);
  registry.set('settings', save.settings);
  registry.set('effectsScale', save.settings.effectsScale);
  registry.set('colorBlindRange', save.settings.colorBlindRange);
  audioBus.setMusicVolume(save.settings.musicVolume);
  audioBus.setEffectsVolume(save.settings.effectsVolume);
}
