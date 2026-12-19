import { generateDailyMap, dateOfDailyId } from '../sim/dailyMap';
import { dailyMapConfig } from './dailyMap';
import type { GameData } from './load';
import type { MapDef } from './schema';
import { validateMapDef } from './validators';

/** The Daily Surprise map for a date, checked with the same rules as the files in data/maps. */
export function dailyMapFor(data: Pick<GameData, 'maps' | 'towers' | 'rounds'>, date: string): MapDef {
  return validateMapDef(generateDailyMap(date, data, dailyMapConfig), data.rounds.length);
}

/** The game data with the day's map added. It is not in `maps` order, so Next and the unlock chain never see it. */
export function withDailyMap(data: GameData, date: string): GameData {
  const map = dailyMapFor(data, date);
  return { ...data, maps: [...data.maps, map], mapsById: new Map([...data.mapsById, [map.id, map]]) };
}

/** The data a run needs: with the day's map when the map id is a daily id, otherwise the data as it is. */
export function dataForMap(data: GameData, mapId: string): GameData {
  const date = dateOfDailyId(mapId);
  return date === null ? data : withDailyMap(data, date);
}
