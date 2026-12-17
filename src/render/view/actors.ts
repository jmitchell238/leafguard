import type Phaser from 'phaser';
import { GLOOP_LOOKS, confettiFrame, friendFrame, gloopBodyPx, gloopFrame, gloopModFrame, projectileFrame } from '../art';
import { particleCount } from '../fx';
import { BossView } from './bossFx';
import { PulseFx } from './pulseFx';
import { MOD_BOUNCY, MOD_HELMET, MOD_SNEAKY } from '../../sim/pools';
import type { SimEvent } from '../../sim/types';
import type { World } from '../../sim/world';

/** How much of a gloop's box the painted body fills, so small gloops stay about as wide as the road. */
const GLOOP_BODY_SHARE = 0.6;

/** Every road starts 80 units past a board edge (left, top, right or bottom). Gloops fade in over their first 60 units of road. */
const GLOOP_FADE_WIDTH = 60;

/** How much of a gloop shows: it fades in as it walks in from the woods, whichever edge its road comes from. */
export function entryFade(distance: number): number {
  return Math.min(1, Math.max(0, distance / GLOOP_FADE_WIDTH));
}

interface Pop {
  image: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
}

/** Pooled pictures for friends, gloops, shots, and confetti. */
export class ActorView {
  private readonly gloops = new Map<number, Phaser.GameObjects.Image>();
  private readonly mods = new Map<number, Phaser.GameObjects.Image>();
  /** Which way each gloop faces (true = left), kept so it does not flip back and forth on tiny moves. */
  private readonly facing = new Map<number, { x: number; left: boolean }>();
  private readonly spareGloops: Phaser.GameObjects.Image[] = [];
  private readonly spareMods: Phaser.GameObjects.Image[] = [];
  private readonly friends = new Map<number, Phaser.GameObjects.Image>();
  private readonly spareFriends: Phaser.GameObjects.Image[] = [];
  private readonly shots = new Map<number, Phaser.GameObjects.Image>();
  private readonly spareShots: Phaser.GameObjects.Image[] = [];
  private readonly pops: Pop[] = [];
  private readonly sparePops: Phaser.GameObjects.Image[] = [];
  private readonly range: Phaser.GameObjects.Graphics;
  private readonly sparkle: Phaser.GameObjects.Graphics;
  private readonly pulses: PulseFx;
  private readonly bosses: BossView;

  constructor(private readonly scene: Phaser.Scene) {
    this.range = scene.add.graphics();
    this.range.setDepth(4);
    this.sparkle = scene.add.graphics();
    this.sparkle.setDepth(5);
    this.pulses = new PulseFx(scene);
    this.bosses = new BossView(scene);
  }

  sync(world: World, rangeUid: number): void {
    this.syncGloops(world);
    this.bosses.sync(world);
    this.startPulses(world);
    this.syncFriends(world, rangeUid);
    this.syncShots(world);
    this.pulses.step(world.time);
    this.burst(world.events);
    this.stepPops();
  }

  private syncGloops(world: World): void {
    const live = new Set<number>();
    const pool = world.enemies;
    for (const index of pool.aliveIndices) {
      if (BossView.draws(world, index)) continue; // bosses are painted by BossView
      const uid = pool.uid[index]!;
      live.add(uid);
      const def = world.enemyList[pool.type[index]!]!;
      const look = uid % GLOOP_LOOKS;
      const sprite = this.take(this.gloops, this.spareGloops, uid, gloopFrame(def.id, 'idle', look), 3);
      // Size by body, so every look of a kind is the same size. Hats and swooshes are extra.
      const size = def.isBlimp ? 220 : Math.max(84, def.radius * 3.6);
      const body = (size * GLOOP_BODY_SHARE) / gloopBodyPx(def.id);
      const x = pool.x[index]!;
      sprite.setPosition(x, pool.y[index]!);
      const seen = this.facing.get(uid);
      if (!seen) this.facing.set(uid, { x, left: false });
      else if (Math.abs(x - seen.x) > 0.4) {
        seen.left = x < seen.x;
        seen.x = x;
      }
      const flip = this.facing.get(uid)?.left ? -1 : 1;
      const sneaky = (pool.mods[index]! & MOD_SNEAKY) !== 0;
      // Gloops walk in from the woods past an edge of the board: they fade in over their first stretch of road.
      const fade = entryFade(pool.distance[index]!);
      sprite.setAlpha((sneaky ? 0.4 : 1) * fade);
      // Gentle squash and stretch, each gloop on its own beat. Off when effects are off.
      const wobbleOn = Number(this.scene.registry.get('effectsScale') ?? 100) > 0;
      const swing = wobbleOn ? Math.sin(world.time * 6 + uid * 1.7) * 0.05 : 0;
      sprite.setScale(body * flip * (1 + swing), body * (1 - swing));
      this.syncMod(world, index, uid, def.radius, (size * GLOOP_BODY_SHARE) / 2);
    }
    this.drawSparkles(world);
    this.drop(this.gloops, this.spareGloops, live);
    this.drop(this.mods, this.spareMods, live);
    for (const id of this.facing.keys()) if (!live.has(id)) this.facing.delete(id);
  }

  private drawSparkles(world: World): void {
    this.sparkle.clear();
    const pool = world.enemies;
    for (const index of pool.aliveIndices) {
      if ((pool.mods[index]! & MOD_SNEAKY) === 0) continue;
      const x = pool.x[index]!;
      const y = pool.y[index]!;
      const spin = world.time * 3 + (pool.uid[index] ?? 0);
      this.sparkle.lineStyle(5, 0xffffff, 0.95);
      this.sparkle.strokeCircle(x, y, 40);
      this.sparkle.fillStyle(0xfff176, 1);
      for (let n = 0; n < 3; n++) {
        const angle = spin + (n * Math.PI * 2) / 3;
        this.sparkle.fillCircle(x + Math.cos(angle) * 34, y + Math.sin(angle) * 34, 7);
      }
    }
  }

  private syncMod(world: World, index: number, uid: number, radius: number, half: number): void {
    const bits = world.enemies.mods[index]!;
    let key = '';
    if ((bits & MOD_HELMET) !== 0) {
      key = gloopModFrame(radius >= 26 ? 'helmet_large' : radius >= 20 ? 'helmet_medium' : 'helmet_small');
    } else if ((bits & MOD_BOUNCY) !== 0) {
      key = gloopModFrame('bouncy');
    } else if ((bits & MOD_SNEAKY) !== 0) {
      key = gloopModFrame('sneaky');
    }
    if (!key) {
      const extra = this.mods.get(uid);
      if (extra) this.park(this.mods, this.spareMods, uid, extra);
      return;
    }
    const badge = this.take(this.mods, this.spareMods, uid, key, 5);
    const x = world.enemies.x[index]!;
    const y = world.enemies.y[index]!;
    badge.setAlpha(entryFade(world.enemies.distance[index]!));
    badge.setPosition(x, (bits & MOD_BOUNCY) !== 0 ? y - half - 8 : (bits & MOD_HELMET) !== 0 ? y - half * 0.78 : y - radius * 0.2);
    badge.setDisplaySize((bits & MOD_HELMET) !== 0 ? half * 1.1 : 22, (bits & MOD_HELMET) !== 0 ? 16 : 14);
  }

  private syncFriends(world: World, rangeUid: number): void {
    const live = new Set<number>();
    this.range.clear();
    const lifted = Number(this.scene.registry.get('movingUid') ?? 0);
    for (const tower of world.towers) {
      live.add(tower.uid);
      const def = world.towersById.get(tower.towerId);
      const sprite = this.take(this.friends, this.spareFriends, tower.uid, friendFrame(tower.towerId, 'base', 'idle', 0), 2);
      const size = 128;
      sprite.setPosition(tower.x, tower.y);
      const [sx, sy] = this.pulses.squashFor(tower.uid, world.time);
      sprite.setDisplaySize(size * sx, size * sy);
      sprite.setAlpha(tower.uid === lifted ? 0.3 : 1); // a lifted friend leaves a faint mark where it will spring back to
      const dots = tower.tiers[0] + tower.tiers[1] + tower.tiers[2];
      if (tower.uid === rangeUid) {
        const blind = this.scene.registry.get('colorBlindRange') === true;
        this.range.lineStyle(4, blind ? 0x00bcd4 : 0x2e7d32, 0.7);
        this.range.strokeCircle(tower.x, tower.y, tower.attack.range);
      }
      if (dots > 0) {
        this.range.fillStyle(0xffffff, 1);
        for (let n = 0; n < dots; n++) {
          this.range.fillCircle(tower.x - (dots - 1) * 6 + n * 12, tower.y + size / 2 + 8, 4);
        }
      }
    }
    this.drop(this.friends, this.spareFriends, live);
  }

  /** Pulse friends (the penguin) have no shot to draw, so each pulse gets a snowball burst. */
  private startPulses(world: World): void {
    const scale = Number(this.scene.registry.get('effectsScale') ?? 100);
    for (const event of world.events) {
      if (event.type !== 'towerFired' || event.kind !== 'pulse') continue;
      const tower = world.towers.find((t) => t.uid === event.towerUid);
      if (tower) this.pulses.play(tower.uid, tower.x, tower.y, tower.attack.range, world.time, scale);
    }
  }

  private syncShots(world: World): void {
    const live = new Set<number>();
    const pool = world.projectiles;
    for (const index of pool.aliveIndices) {
      live.add(index);
      const key = shotKey(pool.damageType[index] ?? 'poke', pool.radius[index] ?? 12);
      const sprite = this.take(this.shots, this.spareShots, index, key, 4);
      sprite.setPosition(pool.x[index]!, pool.y[index]!);
      sprite.setDisplaySize(36, 36);
    }
    this.drop(this.shots, this.spareShots, live);
  }

  private burst(events: readonly SimEvent[]): void {
    const bits = particleCount(Number(this.scene.registry.get('effectsScale') ?? 100));
    if (bits === 0) return;
    for (const event of events) {
      if (event.type !== 'enemyPopped') continue;
      for (let n = 0; n < bits; n++) {
        const image = this.sparePops.pop() ?? this.scene.add.image(0, 0, confettiFrame(n));
        image.setActive(true).setVisible(true).setDepth(6);
        image.setPosition(event.x, event.y);
        image.setDisplaySize(28, 28);
        image.setAlpha(1);
        const angle = (n / 6) * Math.PI * 2;
        this.pops.push({ image, vx: Math.cos(angle) * 80, vy: Math.sin(angle) * 80 - 40, life: 0.45 });
      }
    }
  }

  private stepPops(): void {
    const dt = 1 / 60;
    for (let n = this.pops.length - 1; n >= 0; n--) {
      const pop = this.pops[n];
      if (!pop) continue;
      pop.life -= dt;
      pop.image.x += pop.vx * dt;
      pop.image.y += pop.vy * dt;
      pop.image.setAlpha(Math.max(0, pop.life / 0.45));
      if (pop.life <= 0) {
        pop.image.setActive(false).setVisible(false);
        this.sparePops.push(pop.image);
        this.pops.splice(n, 1);
      }
    }
  }

  private take(
    live: Map<number, Phaser.GameObjects.Image>,
    spare: Phaser.GameObjects.Image[],
    id: number,
    key: string,
    depth: number,
  ): Phaser.GameObjects.Image {
    let sprite = live.get(id);
    if (!sprite) {
      sprite = spare.pop() ?? this.scene.add.image(0, 0, key);
      sprite.setActive(true).setVisible(true);
      live.set(id, sprite);
    }
    if (sprite.texture.key !== key) sprite.setTexture(key);
    sprite.setDepth(depth);
    return sprite;
  }

  private drop(live: Map<number, Phaser.GameObjects.Image>, spare: Phaser.GameObjects.Image[], keep: Set<number>): void {
    for (const [id, sprite] of live) {
      if (keep.has(id)) continue;
      this.park(live, spare, id, sprite);
    }
  }

  private park(
    live: Map<number, Phaser.GameObjects.Image>,
    spare: Phaser.GameObjects.Image[],
    id: number,
    sprite: Phaser.GameObjects.Image,
  ): void {
    sprite.setActive(false).setVisible(false);
    live.delete(id);
    spare.push(sprite);
  }
}

function shotKey(damageType: string, radius: number): string {
  if (damageType === 'boom') return projectileFrame('clap', 0);
  if (damageType === 'chill') return projectileFrame('chill_ring', 0);
  if (damageType === 'sticky') return projectileFrame('honey', 0);
  if (radius <= 8) return projectileFrame('quill', 0);
  return projectileFrame('acorn', 0);
}
