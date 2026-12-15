import type Phaser from 'phaser';
import { confettiFrame, friendFrame, gloopFrame, gloopModFrame, projectileFrame } from '../art';
import { particleCount } from '../fx';
import { MOD_BOUNCY, MOD_HELMET, MOD_SNEAKY } from '../../sim/pools';
import type { SimEvent } from '../../sim/types';
import type { World } from '../../sim/world';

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

  constructor(private readonly scene: Phaser.Scene) {
    this.range = scene.add.graphics();
    this.range.setDepth(4);
    this.sparkle = scene.add.graphics();
    this.sparkle.setDepth(5);
  }

  sync(world: World, rangeUid: number): void {
    this.syncGloops(world);
    this.syncFriends(world, rangeUid);
    this.syncShots(world);
    this.burst(world.events);
    this.stepPops();
  }

  private syncGloops(world: World): void {
    const live = new Set<number>();
    const pool = world.enemies;
    for (const index of pool.aliveIndices) {
      const uid = pool.uid[index]!;
      live.add(uid);
      const def = world.enemyList[pool.type[index]!]!;
      const sprite = this.take(this.gloops, this.spareGloops, uid, gloopFrame(def.id, 'idle', 0), 3);
      const size = def.isBlimp ? 220 : Math.max(84, def.radius * 3.6);
      sprite.setPosition(pool.x[index]!, pool.y[index]!);
      sprite.setDisplaySize(size, size);
      const sneaky = (pool.mods[index]! & MOD_SNEAKY) !== 0;
      sprite.setAlpha(sneaky ? 0.4 : 1);
      const wobble = 1 + Math.sin(world.time * 6 + uid) * 0.06;
      sprite.setScale(sprite.scaleX * wobble, sprite.scaleY * wobble);
      this.syncMod(world, index, uid, def.radius);
    }
    this.drawSparkles(world);
    this.drop(this.gloops, this.spareGloops, live);
    this.drop(this.mods, this.spareMods, live);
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

  private syncMod(world: World, index: number, uid: number, radius: number): void {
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
    badge.setPosition(x, (bits & MOD_BOUNCY) !== 0 ? y - radius - 8 : y - radius * 0.2);
    badge.setDisplaySize((bits & MOD_HELMET) !== 0 ? radius * 1.6 : 22, (bits & MOD_HELMET) !== 0 ? 14 : 14);
  }

  private syncFriends(world: World, rangeUid: number): void {
    const live = new Set<number>();
    this.range.clear();
    for (const tower of world.towers) {
      live.add(tower.uid);
      const def = world.towersById.get(tower.towerId);
      const sprite = this.take(this.friends, this.spareFriends, tower.uid, friendFrame(tower.towerId, 'base', 'idle', 0), 2);
      const size = 128;
      sprite.setPosition(tower.x, tower.y);
      sprite.setDisplaySize(size, size);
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
