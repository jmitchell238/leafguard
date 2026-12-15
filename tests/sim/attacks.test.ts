import { expect, test } from 'vitest';
import type { AttackDef } from '../../src/data/schema';
import { loadGameData } from '../../src/data/load';
import { fireArc, firePulse, fireRing, launchStraight } from '../../src/sim/systems/attack';
import { spawnOne } from '../../src/sim/systems/spawn';
import { stepProjectiles } from '../../src/sim/systems/projectile';
import { World } from '../../src/sim/world';

const data = loadGameData();

function attack(overrides: Partial<AttackDef>): AttackDef {
  return {
    kind: 'straight',
    projectile: 'test',
    damage: 1,
    pierce: 1,
    rate: 1,
    range: 200,
    projectileSpeed: 100,
    damageType: 'poke',
    count: 1,
    spreadDeg: 0,
    splashRadius: 0,
    slowFactor: 1,
    slowDuration: 0,
    blimpBonus: 0,
    seesSneaky: false,
    slowsBlimps: false,
    ...overrides,
  };
}

function game(): World {
  return new World(data, 'meadow', 'easy');
}

function place(world: World, id: string, x: number, y: number, mods: { sneaky?: true } = {}): number {
  const index = spawnOne(world, id, mods, 400);
  world.enemies.x[index] = x;
  world.enemies.y[index] = y;
  return index;
}

function typeId(world: World, index: number): string {
  return world.enemyList[world.enemies.type[index]!]!.id;
}

test('a straight shot with pierce 2 pops two berries and then is gone', () => {
  const world = game();
  place(world, 'berry', 0, 0);
  place(world, 'berry', 60, 0);
  place(world, 'berry', 120, 0);
  launchStraight(world, attack({ pierce: 2, projectileSpeed: 80, range: 400 }), -40, 0, 0);
  for (let n = 0; n < 20 && world.projectiles.count > 0; n++) stepProjectiles(world, 0.25);
  expect(world.projectiles.count).toBe(0);
  expect(world.enemies.count).toBe(1);
  expect(typeId(world, world.enemies.aliveIndices[0]!)).toBe('berry');
});

test('a damage 3 shot does not hit the children that just popped out', () => {
  const world = game();
  const index = spawnOne(world, 'bubblegum', {}, 400);
  const x = world.enemies.x[index]!;
  const y = world.enemies.y[index]!;
  launchStraight(world, attack({ damage: 3, pierce: 5, projectileSpeed: 1, range: 400 }), x, y, 0);
  for (let n = 0; n < 8; n++) stepProjectiles(world, 0.05);
  expect(world.enemies.count).toBe(1);
  expect(typeId(world, world.enemies.aliveIndices[0]!)).toBe('blueberry');
});

test('an arc shell splashes at most pierce enemies and only inside the splash', () => {
  const world = game();
  const center = spawnOne(world, 'berry', {}, 500);
  const x = world.enemies.x[center]!;
  const y = world.enemies.y[center]!;
  for (let n = 0; n < 14; n++) place(world, 'berry', x, y);
  const outsider = place(world, 'berry', x + 200, y);
  const shot = attack({
    kind: 'arc',
    splashRadius: 70,
    pierce: 12,
    projectileSpeed: 400,
    range: 300,
  });
  fireArc(world, shot, x - 30, y, 1, center);
  for (let n = 0; n < 10 && world.projectiles.count > 0; n++) stepProjectiles(world, 0.2);
  expect(world.projectiles.count).toBe(0);
  expect(world.enemies.alive[outsider]).toBe(1);
  expect(world.enemies.count).toBe(4);
});

test('ring volleys alternate by half a step', () => {
  const world = game();
  place(world, 'berry', 10, 0);
  const shot = attack({ kind: 'ring', count: 8, pierce: 1, projectileSpeed: 50, range: 80, damage: 0 });
  expect(fireRing(world, shot, 0, 0, 1, 0)).toBe(true);
  const first = world.projectiles.aliveIndices.map((index) => {
    const degrees = (Math.atan2(world.projectiles.vy[index]!, world.projectiles.vx[index]!) * 180) / Math.PI;
    return (degrees + 360) % 360;
  });
  expect(first.sort((a, b) => a - b).map((n) => Math.round(n))).toEqual([0, 45, 90, 135, 180, 225, 270, 315]);
  for (const index of [...world.projectiles.aliveIndices]) world.projectiles.free(index);
  expect(fireRing(world, shot, 0, 0, 1, 1)).toBe(true);
  const second = world.projectiles.aliveIndices.map((index) => {
    const degrees = (Math.atan2(world.projectiles.vy[index]!, world.projectiles.vx[index]!) * 180) / Math.PI;
    return (degrees + 360) % 360;
  });
  expect(second.sort((a, b) => a - b).map((n) => Math.round(n * 10) / 10)).toEqual([
    22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5,
  ]);
});

test('a pulse hits everyone in range once and does not fire into empty air', () => {
  const empty = game();
  const quiet = attack({ kind: 'pulse', range: 90, pierce: 40 });
  expect(firePulse(empty, quiet, 0, 0, 1)).toBe(false);
  expect(empty.events.some((event) => event.type === 'towerFired')).toBe(false);

  const world = game();
  place(world, 'berry', 40, 0);
  place(world, 'berry', 200, 0);
  const sneaky = place(world, 'berry', 30, 0, { sneaky: true });
  firePulse(world, quiet, 0, 0, 1);
  expect(world.enemies.alive[sneaky]).toBe(1);
  expect(world.enemies.count).toBe(2);
  expect(world.events.filter((event) => event.type === 'projectileHit')).toHaveLength(1);
});

test('a straight shot disappears after range plus 100 with no hit', () => {
  const world = game();
  launchStraight(world, attack({ range: 100, projectileSpeed: 50, pierce: 2 }), 0, 0, 0);
  stepProjectiles(world, 1);
  stepProjectiles(world, 1);
  stepProjectiles(world, 1);
  expect(world.projectiles.count).toBe(1);
  stepProjectiles(world, 1);
  expect(world.projectiles.count).toBe(0);
});

test('boom skips shadows, and sneaky gloops are skipped when the shot cannot see them', () => {
  const world = game();
  const shadow = place(world, 'shadow', 20, 0);
  const sneaky = place(world, 'berry', 10, 0, { sneaky: true });
  const berry = place(world, 'berry', 30, 0);
  firePulse(world, attack({ kind: 'pulse', damageType: 'boom', range: 90, pierce: 40, seesSneaky: false }), 0, 0, 1);
  expect(world.enemies.alive[shadow]).toBe(1);
  expect(world.enemies.alive[sneaky]).toBe(1);
  expect(world.enemies.alive[berry]).toBe(0);

  const splash = game();
  const hidden = place(splash, 'shadow', 0, 0);
  const seen = place(splash, 'berry', 0, 0);
  launchStraight(
    splash,
    attack({ damageType: 'boom', splashRadius: 40, pierce: 5, projectileSpeed: 10, range: 100 }),
    0,
    0,
    0,
  );
  stepProjectiles(splash, 0.05);
  expect(splash.enemies.alive[hidden]).toBe(1);
  expect(splash.enemies.alive[seen]).toBe(0);
});
