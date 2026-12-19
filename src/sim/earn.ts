import type { World } from './world';

/** Pick one power-up id uniformly. `rng` is injected so the same seed always gives the same pick. */
export function pickReward(ids: readonly string[], rng: () => number): string | null {
  if (ids.length === 0) return null;
  return ids[Math.min(ids.length - 1, Math.floor(rng() * ids.length))] ?? null;
}

/** A boss gloop was popped at x,y: add data's bossDrop random power-ups to the backpack. */
export function earnFromBoss(world: World, x: number, y: number): void {
  const { items, earn } = world.source.powerups;
  const ids = items.map((item) => item.id);
  for (let n = 0; n < earn.bossDrop; n++) {
    const id = pickReward(ids, world.earnRng);
    if (id === null) return;
    world.backpack[id] = (world.backpack[id] ?? 0) + 1;
    world.events.push({ type: 'powerupEarned', powerupId: id, x, y });
  }
}
