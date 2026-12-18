import difficultiesJson from '../../data/difficulties.json';
import enemiesJson from '../../data/enemies.json';
import roundsJson from '../../data/rounds.json';
import towersJson from '../../data/towers.json';
import { powerupsData, type PowerupsData } from './powerups';
import type { DifficultyDef, EnemyDef, MapDef, RoundDef, TowerDef } from './schema';
import { validateGameFiles } from './validators';

export interface GameData {
  towers: TowerDef[];
  enemies: EnemyDef[];
  rounds: RoundDef[];
  difficulties: DifficultyDef[];
  maps: MapDef[];
  powerups: PowerupsData;
  towersById: ReadonlyMap<string, TowerDef>;
  enemiesById: ReadonlyMap<string, EnemyDef>;
  roundsByNumber: ReadonlyMap<number, RoundDef>;
  difficultiesById: ReadonlyMap<DifficultyDef['id'], DifficultyDef>;
  mapsById: ReadonlyMap<string, MapDef>;
}

// Every map file in data/maps is a level. They are sorted by level.order below.
const mapModules = import.meta.glob('../../data/maps/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;

function mapFiles(): { file: string; data: unknown }[] {
  return Object.entries(mapModules)
    .map(([path, data]) => ({ file: `data/maps/${path.split('/').pop() ?? path}`, data }))
    .sort((a, b) => a.file.localeCompare(b.file));
}

export function loadGameData(): GameData {
  const files = validateGameFiles({
    towers: towersJson,
    enemies: enemiesJson,
    rounds: roundsJson,
    difficulties: difficultiesJson,
    maps: mapFiles(),
  });
  return {
    towers: files.towers,
    enemies: files.enemies,
    rounds: files.rounds,
    difficulties: files.difficulties,
    powerups: powerupsData,
    maps: [...files.maps].sort((a, b) => a.level.order - b.level.order),
    towersById: new Map(files.towers.map((tower) => [tower.id, tower])),
    enemiesById: new Map(files.enemies.map((enemy) => [enemy.id, enemy])),
    roundsByNumber: new Map(files.rounds.map((round) => [round.round, round])),
    difficultiesById: new Map(files.difficulties.map((difficulty) => [difficulty.id, difficulty])),
    mapsById: new Map(files.maps.map((map) => [map.id, map])),
  };
}
