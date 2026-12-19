import { decodeBlob, encodeBlob } from './codec';
import { readSave } from './migrate';
import { profilesFrom, type Profiles } from './profiles';
import type { SaveData } from './types';

/** Every player and every player's save, as one file the grown-up can keep. */
export interface Backup {
  profiles: Profiles;
  /** Player id -> save. */
  saves: Record<string, SaveData>;
}

const KIND = 'leafguard-backup';

export function backupFileName(date: string): string {
  return `leafguard-save-${date}.txt`;
}

/** One encoded string (LG1:...) holding the whole backup. */
export function buildBackup(profiles: Profiles, saves: Record<string, SaveData>, createdAt: string): string {
  return encodeBlob({ kind: KIND, version: 1, createdAt, profiles, saves });
}

export type ParsedBackup = { ok: true; backup: Backup; createdAt: string } | { ok: false; reason: string };

/** Check a backup file: the checksum, the shape, and that each player's save reads cleanly. */
export function parseBackup(text: string): ParsedBackup {
  const decoded = decodeBlob(text.trim());
  if (!decoded.ok) return { ok: false, reason: decoded.reason };
  const value = decoded.value;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, reason: 'not a backup' };
  const record = value as Record<string, unknown>;
  if (record.kind !== KIND || record.version !== 1) return { ok: false, reason: 'not a Leafguard backup' };
  const profiles = profilesFrom(record.profiles);
  const source = record.saves;
  if (typeof source !== 'object' || source === null || Array.isArray(source)) return { ok: false, reason: 'no saves' };
  const saves: Record<string, SaveData> = {};
  for (const player of profiles.players) {
    const read = readSave((source as Record<string, unknown>)[player.id]);
    if (read.corrupt) return { ok: false, reason: `save of ${player.id} is damaged` };
    saves[player.id] = read.save;
  }
  return { ok: true, backup: { profiles, saves }, createdAt: typeof record.createdAt === 'string' ? record.createdAt : '' };
}
