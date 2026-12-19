import type { TargetMode } from '../data/schema';
import { applyUpgrades } from './stats';
import type { TowerState } from './types';
import { World, type WorldData } from './world';

export interface SavedTower {
  towerId: string;
  x: number;
  y: number;
  tiers: [number, number, number];
  targetMode: TargetMode;
  paid: number;
}

export interface Autosave {
  mapId: string;
  difficultyId: 'easy' | 'normal';
  round: number;
  seeds: number;
  hearts: number;
  towers: SavedTower[];
}

/** The board as it stands between rounds: seeds, hearts, and each friend. */
export function toAutosave(world: World): Autosave {
  return {
    mapId: world.map.id,
    difficultyId: world.difficultyId,
    round: world.round,
    seeds: world.seeds,
    hearts: world.hearts,
    towers: world.towers.map((tower) => ({
      towerId: tower.towerId,
      x: tower.x,
      y: tower.y,
      tiers: [tower.tiers[0], tower.tiers[1], tower.tiers[2]],
      targetMode: tower.targetMode,
      paid: tower.paid,
    })),
  };
}

function friendFromSave(world: World, saved: SavedTower): TowerState {
  const def = world.towersById.get(saved.towerId);
  if (!def) throw new Error(`data/towers.json: ${saved.towerId}: unknown tower`);
  const tiers: [number, number, number] = [saved.tiers[0], saved.tiers[1], saved.tiers[2]];
  const owned = def.upgrades.filter((upgrade) => upgrade.tier <= tiers[upgrade.path]);
  const uid = world.nextTowerUid;
  world.nextTowerUid += 1;
  return {
    uid,
    towerId: saved.towerId,
    x: saved.x,
    y: saved.y,
    tiers,
    targetMode: saved.targetMode,
    cooldown: 0,
    volley: 0,
    paid: saved.paid,
    attack: applyUpgrades(def.baseAttack, owned),
  };
}

/** A new idle world from a save. Attack stats are rebuilt from each friend's tiers. */
export function fromAutosave(save: Autosave, data: WorldData): World {
  const world = new World(data, save.mapId, save.difficultyId, {
    seeds: save.seeds,
    hearts: save.hearts,
  });
  world.round = save.round;
  world.towers = save.towers.map((saved) => friendFromSave(world, saved));
  world.autosave = toAutosave(world);
  return world;
}

/**
 * What to save after the player does something during a run.
 * Between rounds this is the board exactly as it stands. In the middle of a round a resume starts that round
 * again from its beginning, so it keeps the round's starting seeds and hearts and the friends as they are now;
 * seeds drop by what was spent on friends since the round began (a sold friend gives its full price back here).
 */
export function liveAutosave(world: World): Autosave {
  const now = toAutosave(world);
  if (world.phase !== 'running') return now;
  const start = world.autosave;
  const paid = (towers: readonly SavedTower[]): number => towers.reduce((sum, tower) => sum + tower.paid, 0);
  const spent = paid(now.towers) - paid(start.towers);
  return { ...start, towers: now.towers, seeds: Math.max(0, start.seeds - spent) };
}

/**
 * A short text that changes whenever the player does something worth saving mid-run: a friend placed, moved,
 * upgraded, sold or re-aimed, a power-up used, or a round started or ended. Seeds earned from pops do not count.
 */
export function playSignature(world: World): string {
  const towers = world.towers.map((t) => `${t.uid}:${t.x},${t.y}:${t.tiers.join('')}:${t.targetMode}:${t.paid}`).join('|');
  const pack = Object.keys(world.backpack)
    .sort()
    .map((id) => `${id}=${world.backpack[id]}`)
    .join(',');
  return `${world.phase}/${world.round}/${towers}/${pack}${world.phase === 'idle' ? `/${world.seeds}/${world.hearts}` : ''}`;
}
