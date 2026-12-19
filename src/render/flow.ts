import type Phaser from 'phaser';
import { log } from '../platform/log';
import type { Autosave } from '../sim/snapshot';

export interface RunRequest {
  mapId: string;
  difficultyId: 'easy' | 'normal';
  autosave: Autosave | null;
}

/** Stop the meadow and open a new one. */
export function startRun(from: Phaser.Scene, run: RunRequest): void {
  log('flow', 'startRun', { map: run.mapId, difficulty: run.difficultyId, resume: run.autosave !== null, from: from.scene.key });
  from.registry.set('run', run);
  from.scene.stop('Settings');
  from.scene.stop('Pause');
  from.scene.stop('Victory');
  from.scene.stop('Defeat');
  from.scene.stop('Hud');
  from.scene.start('Game');
}

/** Leave the meadow for the title. The autosave stays on the device. */
export function goTitle(from: Phaser.Scene): void {
  log('flow', 'goTitle', { from: from.scene.key });
  from.scene.stop('Settings');
  from.scene.stop('Pause');
  from.scene.stop('Victory');
  from.scene.stop('Defeat');
  from.scene.stop('Hud');
  from.scene.stop('Game');
  from.scene.start('Title');
}

export function releasePlayInput(from: Phaser.Scene): void {
  const pauseOpen = from.scene.isActive('Pause') || from.scene.isActive('Victory') || from.scene.isActive('Defeat');
  for (const key of ['Hud', 'Title']) {
    if (pauseOpen || !from.scene.isActive(key)) continue;
    log('input', `releasePlayInput re-enables ${key}`);
    from.scene.get(key).input.enabled = true;
  }
}
