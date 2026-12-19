import type Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import { loadGameData } from '../../data/load';
import { shareLog } from '../../platform/diagnostics';
import { log, logWarn, logger } from '../../platform/log';
import { browserShareEnv, resultText, shareTextFile } from '../../platform/logShare';
import { today } from '../../platform/today';
import { backupFileName, parseBackup, type Backup } from '../../save/backup';
import { gameSave } from '../../save/device';
import { fitSaveToLevels } from '../../save/migrate';
import { applySave } from '../applySave';
import { roundButton, woodText } from './menu';

/** The grown-up tools shared by the Debug menu and the long-press overlay on the title. */
export type Say = (text: string) => void;

export async function shareLogTool(say: Say): Promise<void> {
  say('Sharing...');
  try {
    say(resultText(await shareLog()));
  } catch (error) {
    logWarn('share', 'share log crashed', { error: String(error) });
    say('Could not share');
  }
}

export async function clearLogTool(say: Say): Promise<void> {
  await logger.clear();
  say('Log cleared');
}

/** Every player and save as one encoded text file, through the share sheet (or a download). */
export async function backupTool(say: Say): Promise<void> {
  say('Backing up...');
  try {
    const date = today();
    const content = await (await gameSave()).exportAll(date);
    const result = await shareTextFile(browserShareEnv(), {
      fileName: backupFileName(date),
      title: 'Leafguard save',
      subject: `Leafguard save backup ${date}`,
      content,
    });
    log('backup', 'backup made', { result, bytes: content.length });
    say(resultText(result));
  } catch (error) {
    logWarn('backup', 'backup failed', { error: String(error) });
    say('Could not back up');
  }
}

/** Open the file picker (must run inside a tap), check the file, then ask before replacing anything. */
export function restoreTool(scene: Phaser.Scene, center: { x: number; y: number }, say: Say, onRestored: () => void): void {
  if (typeof document === 'undefined') return;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.txt,text/plain';
  input.style.display = 'none';
  document.body.appendChild(input);
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.remove();
    if (!file) return;
    void file
      .text()
      .then((text) => {
        const parsed = parseBackup(text);
        if (!parsed.ok) {
          logWarn('backup', 'restore file rejected', { reason: parsed.reason });
          say('Not a good backup file');
          return;
        }
        log('backup', 'restore file ok', { players: parsed.backup.profiles.players.length, createdAt: parsed.createdAt });
        confirmRestore(scene, center, parsed.backup, say, onRestored);
      })
      .catch((error: unknown) => {
        logWarn('backup', 'restore file unreadable', { error: String(error) });
        say('Could not read the file');
      });
  });
  input.addEventListener('cancel', () => input.remove());
  input.click();
}

/** A picture card: replace every save with the backup? A check mark says yes, a cross says no. */
function confirmRestore(scene: Phaser.Scene, center: { x: number; y: number }, backup: Backup, say: Say, onRestored: () => void): void {
  const { x, y } = center;
  const layer = scene.add.container(0, 0).setDepth(5000);
  const dim = scene.add.rectangle(x, y, 4000, 3000, 0x143018, 0.7);
  dim.setInteractive({ useHandCursor: false });
  const card = scene.add.rectangle(x, y, 900, 520, 0xfff8e8).setStrokeStyle(10, 0x6d4c41);
  const words = scene.add
    .text(x, y - 130, `Replace ALL saves with this backup?\n${backup.profiles.players.length} players`, woodText(44, { align: 'center' }))
    .setOrigin(0.5);
  const close = (): void => layer.destroy();
  const yes = roundButton(scene, x - 170, y + 110, 210, 'check', () => {
    close();
    void (async () => {
      try {
        const store = await gameSave();
        const save = await store.restoreAll(backup);
        applySave(scene.registry, fitSaveToLevels(save, loadGameData()));
        scene.registry.set('profiles', store.profiles());
        log('backup', 'restore done');
        say('Restored!');
        onRestored();
      } catch (error) {
        logWarn('backup', 'restore failed', { error: String(error) });
        say('Restore failed');
      }
    })();
  });
  const no = roundButton(scene, x + 170, y + 110, 210, 'cross', () => {
    log('backup', 'restore cancelled');
    close();
  });
  layer.add([dim, card, words, yes.root, no.root]);
  audioBus.play('tap');
}
