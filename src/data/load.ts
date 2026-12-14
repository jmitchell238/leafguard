import difficultiesJson from '../../data/difficulties.json';
import enemiesJson from '../../data/enemies.json';
import meadowJson from '../../data/maps/meadow.json';
import roundsJson from '../../data/rounds.json';
import towersJson from '../../data/towers.json';
import type { DifficultyDef, EnemyDef, MapDef, RoundDef, TowerDef } from './schema';
import { validateGameFiles } from './validators';

export interface GameData {
  towers: TowerDef[];
  enemies: EnemyDef[];
  rounds: RoundDef[];
  difficulties: DifficultyDef[];
  maps: MapDef[];
  towersById: ReadonlyMap<string, TowerDef>;
  enemiesById: ReadonlyMap<string, EnemyDef>;
  roundsByNumber: ReadonlyMap<number, RoundDef>;
  difficultiesById: ReadonlyMap<DifficultyDef['id'], DifficultyDef>;
  mapsById: ReadonlyMap<string, MapDef>;
}

export function loadGameData(): GameData {
  const files = validateGameFiles({
    towers: towersJson,
    enemies: enemiesJson,
    rounds: roundsJson,
    difficulties: difficultiesJson,
    maps: [{ file: 'data/maps/meadow.json', data: meadowJson }],
  });
  return {
    towers: files.towers,
    enemies: files.enemies,
    rounds: files.rounds,
    difficulties: files.difficulties,
    maps: files.maps,
    towersById: new Map(files.towers.map((tower) => [tower.id, tower])),
    enemiesById: new Map(files.enemies.map((enemy) => [enemy.id, enemy])),
    roundsByNumber: new Map(files.rounds.map((round) => [round.round, round])),
    difficultiesById: new Map(files.difficulties.map((difficulty) => [difficulty.id, difficulty])),
    mapsById: new Map(files.maps.map((map) => [map.id, map])),
  };
}
