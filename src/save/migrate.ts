import type { Autosave, SavedTower } from '../sim/snapshot';
import { decorFrom } from './decor';
import { giftFrom } from './dailyGift';
import { powerupsFrom } from './powerups';
import { stickersFrom } from './stickers';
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
  const save = raw as unknown as SaveData;
  // Older saves also carry a `placement` choice; tap and drag now always both work, so it is dropped.
  const { placement: _placement, ...settings } = save.settings as SaveData['settings'] & { placement?: unknown };
  return { ...save, settings: { ...defaultSettings(), ...settings }, best: bestFrom(raw.best, save.stars), powerups: powerupsFrom(raw.powerups), gift: giftFrom(raw.gift), stickers: stickersFrom(raw.stickers), decor: decorFrom(raw.decor) };
}

/**
 * Saves from before performance stars have no `best`. Fill it from the old flags: a Normal win counts
 * as 2, an Easy win as 1. Entries already saved are kept when valid.
 */
function bestFrom(raw: unknown, stars: SaveData['stars']): SaveData['best'] {
  const best: SaveData['best'] = {};
  for (const [mapId, flags] of Object.entries(stars)) {
    if (flags.normal) best[mapId] = 2;
    else if (flags.easy) best[mapId] = 1;
  }
  if (isRecord(raw)) {
    for (const [mapId, value] of Object.entries(raw)) {
      if (value === 1 || value === 2 || value === 3) best[mapId] = Math.max(best[mapId] ?? 0, value) as 1 | 2 | 3;
    }
  }
  return best;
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
  if (typeof raw.autoStart === 'boolean') base.autoStart = raw.autoStart;
  if (typeof raw.gameHints === 'boolean') base.gameHints = raw.gameHints;
  if (typeof raw.colorBlindRange === 'boolean') base.colorBlindRange = raw.colorBlindRange;
  if (typeof raw.bigButtons === 'boolean') base.bigButtons = raw.bigButtons;
  if (typeof raw.showAimChoice === 'boolean') base.showAimChoice = raw.showAimChoice;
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

/** The slice of the game data that decides whether an autosave still fits. */
export interface LevelRanges {
  maps: readonly { id: string; level: { firstRound: number; lastRound: number } }[];
}

/**
 * Levels are maps of ten rounds. An autosave from the old 40-round meadow (or any save whose map
 * is unknown or whose round is outside that map's range) cannot be resumed, so it is dropped.
 * Stars are kept: a star on the meadow still unlocks the next map.
 */
export function fitSaveToLevels(save: SaveData, data: LevelRanges): SaveData {
  const auto = save.autosave;
  if (!auto) return save;
  const map = data.maps.find((entry) => entry.id === auto.mapId);
  const fits = map !== undefined && auto.round >= map.level.firstRound && auto.round <= map.level.lastRound;
  return fits ? save : { ...save, autosave: null };
}

/** Map N is open when it is the first level, or the map before it has any star. */
export function unlockedMapIds(
  data: { maps: readonly { id: string; level: { order: number } }[] },
  stars: SaveData['stars'],
): Set<string> {
  const ordered = [...data.maps].sort((a, b) => a.level.order - b.level.order);
  const open = new Set<string>();
  ordered.forEach((map, index) => {
    const before = ordered[index - 1];
    if (index === 0 || (before && (stars[before.id]?.easy || stars[before.id]?.normal))) open.add(map.id);
  });
  return open;
}

/** The map after this one in level order, or undefined on the last map. */
export function nextMapId(data: { maps: readonly { id: string; level: { order: number } }[] }, mapId: string): string | undefined {
  const ordered = [...data.maps].sort((a, b) => a.level.order - b.level.order);
  const index = ordered.findIndex((map) => map.id === mapId);
  return index >= 0 ? ordered[index + 1]?.id : undefined;
}

/**
 * A last resort for a version 1 save that fails the strict check (for example one field is off): keep every
 * part that is still valid instead of dropping the whole save. Returns null when it is not even a version 1 record.
 */
export function salvageSave(raw: unknown): SaveData | null {
  if (!isRecord(raw) || raw.version !== 1) return null;
  const save = defaultSave();
  if (isRecord(raw.settings)) save.settings = settingsFrom(raw.settings);
  if (typeof raw.tutorialDone === 'boolean') save.tutorialDone = raw.tutorialDone;
  if (isRecord(raw.stars)) {
    for (const [mapId, flags] of Object.entries(raw.stars)) {
      if (isRecord(flags)) save.stars[mapId] = { easy: flags.easy === true, normal: flags.normal === true };
    }
  }
  save.best = bestFrom(raw.best, save.stars);
  if (isAutosave(raw.autosave)) save.autosave = raw.autosave;
  save.powerups = powerupsFrom(raw.powerups);
  save.gift = giftFrom(raw.gift);
  save.stickers = stickersFrom(raw.stickers);
  save.decor = decorFrom(raw.decor);
  return save;
}
