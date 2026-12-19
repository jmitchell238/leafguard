import type { SimEvent } from '../sim/types';

export interface EventLogContext {
  /** 'run #3' */
  tag: string;
  mapId: string;
  /** First real round of this level, and how many rounds it has. */
  first: number;
  total: number;
  seeds: number;
  hearts: number;
  friends: number;
  /** Gloops in the round just started, and the bosses still to walk in. */
  enemies: number;
  bosses: string[];
  round: number;
  stars: number;
  isBoss: (enemyId: string) => boolean;
  backpack: Record<string, number>;
}

export interface EventLogLine {
  level: 'info' | 'warn';
  category: string;
  message: string;
  data?: unknown;
}

/** Turn one frame's sim events into log lines. Pure: the Hud calls it just before it clears the list. */
export function eventLogLines(events: readonly SimEvent[], c: EventLogContext): EventLogLine[] {
  const out: EventLogLine[] = [];
  const info = (message: string, data?: unknown): void => void out.push({ level: 'info', category: 'run', message, data });
  const shown = (round: number): string => `${round - c.first + 1}/${c.total}`;
  for (const event of events) {
    switch (event.type) {
      case 'roundStarted':
        info(`${c.tag} round start ${shown(event.round)}`, { abs: event.round, map: c.mapId, enemies: c.enemies, bosses: c.bosses, seeds: c.seeds, hearts: c.hearts, friends: c.friends });
        break;
      case 'roundEnded':
        info(`${c.tag} round end ${shown(event.round)}`, { abs: event.round, bonus: event.bonus, hearts: c.hearts, seeds: c.seeds });
        break;
      case 'bossSpawned':
        info('boss spawned', { id: event.enemyId });
        break;
      case 'enemyPopped':
        if (c.isBoss(event.enemyId)) info('boss popped', { id: event.enemyId });
        break;
      case 'enemyLeaked':
        if (c.isBoss(event.enemyId)) out.push({ level: 'warn', category: 'run', message: 'boss leaked', data: { id: event.enemyId, hearts: event.hearts } });
        break;
      case 'victory':
        info(`${c.tag} VICTORY`, { map: c.mapId, stars: c.stars, hearts: c.hearts, round: c.round });
        break;
      case 'defeat':
        info(`${c.tag} DEFEAT`, { map: c.mapId, round: c.round, shown: shown(c.round), hearts: c.hearts });
        break;
      case 'towerPlaced':
        info('friend placed', { uid: event.towerUid, friends: c.friends, seeds: c.seeds });
        break;
      case 'towerUpgraded':
        info('friend upgraded', { uid: event.towerUid, path: event.path, tier: event.tier });
        break;
      case 'towerSold':
        info('friend sold', { uid: event.towerUid, refund: event.refund });
        break;
      case 'powerupUsed':
        info('power-up used', { id: event.powerupId, left: c.backpack[event.powerupId] });
        break;
      case 'powerupEarned':
        info('power-up earned', { id: event.powerupId });
        break;
      default:
        break;
    }
  }
  return out;
}
