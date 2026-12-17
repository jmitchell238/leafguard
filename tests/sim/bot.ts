import type { GameData } from '../../src/data/load';
import { STEP } from '../../src/sim/loop';
import { canPlace } from '../../src/sim/systems/commands';
import { World } from '../../src/sim/world';

/** The simple strategy used by the balance checks: best-covered spots, friends in rotation, path-one upgrades. */
const ORDER = [
  'acorn_squirrel',
  'acorn_squirrel',
  'porcupine_pal',
  'acorn_squirrel',
  'porcupine_pal',
  'thunderclap_bear',
];

export interface BotResult {
  won: boolean;
  /** Real round number the run ended on. */
  round: number;
  hearts: number;
  towers: number;
  /** Boss ids that were popped and boss ids that reached the treehouse. */
  bossesPopped: string[];
  bossesLeaked: string[];
}

/** Spots beside the road, best first: the ones that see the most road. */
export function coverSpots(world: World, reach: number): { x: number; y: number }[] {
  const squirrel = world.towersById.get('acorn_squirrel');
  if (!squirrel) throw new Error('missing acorn_squirrel');
  const samples: [number, number][] = [];
  for (const road of world.paths) for (let d = 0; d <= road.length; d += 25) samples.push(road.pointAt(d));
  const area = world.map.playArea;
  const spots: { x: number; y: number; score: number }[] = [];
  for (let x = area.x; x <= area.x + area.width; x += 30) {
    for (let y = area.y; y <= area.y + area.height; y += 30) {
      if (!canPlace(world, squirrel, x, y)) continue;
      let score = 0;
      for (const [px, py] of samples) if ((px - x) ** 2 + (py - y) ** 2 <= reach * reach) score += 1;
      if (score > 0) spots.push({ x, y, score });
    }
  }
  return spots.sort((a, b) => b.score - a.score || a.x - b.x || a.y - b.y);
}

/** Friends the bot buys on a map: three rotations of ORDER on the first four maps, six from the fifth on (those start with far more seeds). */
export function friendsFor(order: number): number {
  return ORDER.length * (order <= 4 ? 3 : 6);
}

function shop(world: World, spots: { x: number; y: number }[], friends: number): void {
  for (let k = 0; k < friends; k++) {
    const tierGoal = Math.min(3, 1 + Math.floor(k / 4));
    if (world.towers.length <= k) {
      const id = ORDER[k % ORDER.length]!;
      let bought = false;
      for (const spot of spots) {
        const result = world.dispatch({ type: 'placeTower', towerId: id, x: spot.x, y: spot.y });
        if (result.ok) {
          bought = true;
          break;
        }
        if (result.reason === 'not_enough_seeds') return;
      }
      if (!bought) return;
      continue;
    }
    for (const tower of world.towers) {
      // From the second upgrade stage on, squirrels also learn to see sneaky gloops (path three, tier 2).
      const eyes = tower.towerId === 'acorn_squirrel' && tierGoal >= 2 ? 2 : 0;
      while (tower.tiers[2] < eyes) {
        if (!world.dispatch({ type: 'upgradeTower', towerUid: tower.uid, path: 2 }).ok) return;
      }
      while (tower.tiers[0] < tierGoal) {
        const result = world.dispatch({ type: 'upgradeTower', towerUid: tower.uid, path: 0 });
        if (!result.ok) return;
      }
    }
  }
  // Squirrels learn to see sneaky gloops (path three, tier 2); other friends go to path two.
  for (const tier of [1, 2]) {
    for (const tower of world.towers) {
      if (tower.towerId !== 'acorn_squirrel') continue;
      while (tower.tiers[2] < tier) {
        if (!world.dispatch({ type: 'upgradeTower', towerUid: tower.uid, path: 2 }).ok) return;
      }
    }
  }
  // Everything is bought and path one is full: spend what is left on path two, up to tier 2.
  for (const tier of [1, 2]) {
    for (const tower of world.towers) {
      if (tower.towerId === 'acorn_squirrel') continue;
      while (tower.tiers[1] < tier) {
        if (!world.dispatch({ type: 'upgradeTower', towerUid: tower.uid, path: 1 }).ok) return;
      }
    }
  }
}

/** Play one map from its first round to its last (or until hearts run out). */
export function playLevel(data: GameData, mapId: string, difficultyId: 'easy' | 'normal'): BotResult {
  const world = new World(data, mapId, difficultyId);
  const spots = coverSpots(world, 170);
  const friends = friendsFor(world.map.level.order);
  for (let guard = 0; guard < 400_000 && world.phase !== 'victory' && world.phase !== 'defeat'; guard++) {
    if (world.phase === 'idle') {
      shop(world, spots, friends);
      world.dispatch({ type: 'startRound' });
    }
    world.tick(STEP);
  }
  const ids = (type: 'enemyPopped' | 'enemyLeaked') =>
    world.events.flatMap((event) => (event.type === type && world.enemiesById.get(event.enemyId)?.boss ? [event.enemyId] : []));
  return {
    won: world.phase === 'victory',
    round: world.round,
    hearts: world.hearts,
    towers: world.towers.length,
    bossesPopped: ids('enemyPopped'),
    bossesLeaked: ids('enemyLeaked'),
  };
}
