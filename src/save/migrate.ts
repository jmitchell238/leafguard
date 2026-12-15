import type { Autosave, SavedTower } from '../sim/snapshot';
import { defaultSave, defaultSettings, type SaveData, type Settings } from './types';

export interface ReadSave {
  save: SaveData;
  /** True when the blob could not be used and should be kept under `save.corrupt`. */
  corrupt: boolean;
}

/** Turn a stored blob into a save. Version 0 runs the migration stub. */
export function readSave(raw: unknown): ReadSave {
  if (raw === undefined || raw === null) return { save: defaultSave(), corrupt: false };
  if (!isRecord(raw)) return { save: defaultSave(), corrupt: true };
  if (raw.version === 0) return { save: migrateFromZero(raw), corrupt: false };
  if (raw.version === 1 && isSaveV1(raw)) return { save: asSave(raw), corrupt: false };
  return { save: defaultSave(), corrupt: true };
}

function migrateFromZero(raw: Record<string, unknown>): SaveData {
  const save = defaultSave();
  const source = isRecord(raw.settings) ? raw.settings : raw;
  save.settings = settingsFrom(source);
  return save;
}

function asSave(raw: Record<string, unknown>): SaveData {
  return raw as unknown as SaveData;
}

function isSaveV1(raw: Record<string, unknown>): boolean {
  if (!isRecord(raw.settings) || !isSettings(raw.settings)) return false;
  if (typeof raw.tutorialDone !== 'boolean') return false;
  if (!isStars(raw.stars)) return false;
  if (raw.autosave !== null && !isAutosave(raw.autosave)) return false;
  return true;
}

function isSettings(raw: Record<string, unknown>): boolean {
  return (
    volume(raw.musicVolume) &&
    volume(raw.effectsVolume) &&
    volume(raw.effectsScale) &&
    (raw.placement === 'confirm' || raw.placement === 'drag') &&
    typeof raw.autoStart === 'boolean' &&
    typeof raw.gameHints === 'boolean' &&
    typeof raw.colorBlindRange === 'boolean' &&
    typeof raw.bigButtons === 'boolean'
  );
}

function settingsFrom(raw: Record<string, unknown>): Settings {
  const base = defaultSettings();
  if (volume(raw.musicVolume)) base.musicVolume = raw.musicVolume;
  if (volume(raw.effectsVolume)) base.effectsVolume = raw.effectsVolume;
  if (volume(raw.effectsScale)) base.effectsScale = raw.effectsScale;
  if (raw.placement === 'confirm' || raw.placement === 'drag') base.placement = raw.placement;
  if (typeof raw.autoStart === 'boolean') base.autoStart = raw.autoStart;
  if (typeof raw.gameHints === 'boolean') base.gameHints = raw.gameHints;
  if (typeof raw.colorBlindRange === 'boolean') base.colorBlindRange = raw.colorBlindRange;
  if (typeof raw.bigButtons === 'boolean') base.bigButtons = raw.bigButtons;
  return base;
}

function isStars(raw: unknown): raw is SaveData['stars'] {
  if (!isRecord(raw)) return false;
  return Object.values(raw).every(
    (entry) => isRecord(entry) && typeof entry.easy === 'boolean' && typeof entry.normal === 'boolean',
  );
}

function isAutosave(raw: unknown): raw is Autosave {
  if (!isRecord(raw)) return false;
  if (typeof raw.mapId !== 'string') return false;
  if (raw.difficultyId !== 'easy' && raw.difficultyId !== 'normal') return false;
  if (typeof raw.round !== 'number' || typeof raw.seeds !== 'number' || typeof raw.hearts !== 'number') return false;
  if (!Array.isArray(raw.towers) || !raw.towers.every(isTower)) return false;
  return true;
}

function isTower(raw: unknown): raw is SavedTower {
  if (!isRecord(raw)) return false;
  if (typeof raw.towerId !== 'string' || typeof raw.x !== 'number' || typeof raw.y !== 'number') return false;
  if (typeof raw.paid !== 'number') return false;
  if (raw.targetMode !== 'first' && raw.targetMode !== 'last' && raw.targetMode !== 'close' && raw.targetMode !== 'strong') {
    return false;
  }
  return Array.isArray(raw.tiers) && raw.tiers.length === 3 && raw.tiers.every((tier) => typeof tier === 'number');
}

function volume(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 100;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
