import type Phaser from 'phaser';
import { bossFrame, confettiFrame, gloopFrame, gloopModFrame, kitFrame } from '../art';
import { particleCount } from '../fx';
import { MOD_HELMET } from '../../sim/pools';
import type { SimEvent } from '../../sim/types';
import type { World } from '../../sim/world';

/** The painted boss pictures are this many pixels on their longest side (tools/cut-bosses.py). */
const BOSS_PX = 320;
/** A boss is drawn this many times its hit radius wide. */
const BOSS_SIZE = 2.9;
/** Seconds a hop takes to fly, and how high it goes. */
const HOP_SECONDS = 0.55;
const HOP_HEIGHT = 110;
/** How fast the leaf pile covers and uncovers a hiding boss, in cover per second. */
const COVER_RATE = 5;

interface Hop {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  start: number;
}

interface Piece {
  body: Phaser.GameObjects.Image;
  pile: Phaser.GameObjects.Image;
  helmet: Phaser.GameObjects.Image;
  cover: number;
  hop: Hop | null;
  left: boolean;
  lastX: number;
}

interface Bit {
  image: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  gravity: number;
  spin: number;
  life: number;
  total: number;
}

/** A small repeatable scatter in 0..1, so bursts look random but never use Math.random. */
function scatter(n: number, salt: number): number {
  const v = Math.sin(n * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

/** The four map bosses: the big painted jelly, its leaf pile and helmet, and the confetti when it pops. */
export class BossView {
  private readonly pieces = new Map<number, Piece>();
  private readonly bits: Bit[] = [];
  private burstCount = 0;

  constructor(private readonly scene: Phaser.Scene) {}

  /** True for an enemy this view draws, so the gloop view skips it. */
  static draws(world: World, index: number): boolean {
    return world.enemyList[world.enemies.type[index]!]!.boss !== undefined;
  }

  sync(world: World): void {
    this.react(world);
    const live = new Set<number>();
    const pool = world.enemies;
    const wobbleOn = this.effects() > 0;
    for (const index of pool.aliveIndices) {
      if (!BossView.draws(world, index)) continue;
      const def = world.enemyList[pool.type[index]!]!;
      const uid = pool.uid[index]!;
      live.add(uid);
      const piece = this.piece(uid, def.id);
      let x = pool.x[index]!;
      let y = pool.y[index]!;
      let squashX = 1;
      let squashY = 1;
      const hop = piece.hop;
      if (hop) {
        const p = (world.time - hop.start) / HOP_SECONDS;
        if (p >= 1) piece.hop = null;
        else {
          const eased = p * p * (3 - 2 * p);
          x = hop.fromX + (hop.toX - hop.fromX) * eased;
          y = hop.fromY + (hop.toY - hop.fromY) * eased - Math.sin(Math.PI * p) * HOP_HEIGHT;
          // Crouch, stretch in the air, squash on landing.
          if (p < 0.15) {
            squashX = 1 + 0.2 * (p / 0.15);
            squashY = 1 - 0.2 * (p / 0.15);
          } else if (p > 0.85) {
            const k = (p - 0.85) / 0.15;
            squashX = 1.2 - 0.2 * k;
            squashY = 0.8 + 0.2 * k;
          } else {
            squashX = 0.92;
            squashY = 1.1;
          }
        }
      }
      if (Math.abs(x - piece.lastX) > 0.4) {
        piece.left = x < piece.lastX;
        piece.lastX = x;
      }
      const hidden = pool.hidden[index] === 1;
      piece.cover = Math.min(1, Math.max(0, piece.cover + (hidden ? 1 : -1) * COVER_RATE * (1 / 60)));
      const swing = wobbleOn ? Math.sin(world.time * 3 + uid * 1.7) * 0.04 : 0;
      const base = (def.radius * BOSS_SIZE) / BOSS_PX;
      const grow = 1 - 0.5 * piece.cover;
      piece.body.setPosition(x, y);
      piece.body.setScale(base * grow * squashX * (1 + swing) * (piece.left ? -1 : 1), base * grow * squashY * (1 - swing));
      piece.body.setAlpha(piece.cover >= 1 ? 0 : 1 - piece.cover * 0.6);
      piece.pile.setVisible(piece.cover > 0);
      if (piece.cover > 0) {
        const size = def.radius * 2.2 * piece.cover;
        piece.pile.setPosition(x, y + def.radius * 0.35);
        piece.pile.setDisplaySize(size * (204 / 147), size);
      }
      const helmet = (pool.mods[index]! & MOD_HELMET) !== 0;
      piece.helmet.setVisible(helmet);
      if (helmet) {
        piece.helmet.setPosition(x, y - def.radius * 0.72 * squashY);
        piece.helmet.setDisplaySize(def.radius * 1.5, def.radius * 0.55);
      }
    }
    for (const [uid, piece] of this.pieces) {
      if (live.has(uid)) continue;
      piece.body.destroy();
      piece.pile.destroy();
      piece.helmet.destroy();
      this.pieces.delete(uid);
    }
    this.stepBits();
  }

  private effects(): number {
    return Number(this.scene.registry.get('effectsScale') ?? 100);
  }

  private piece(uid: number, enemyId: string): Piece {
    let piece = this.pieces.get(uid);
    if (piece) return piece;
    const leaf = this.scene.textures.exists(kitFrame('autumn_leaves')) ? kitFrame('autumn_leaves') : kitFrame('bush_round');
    piece = {
      body: this.scene.add.image(0, 0, bossFrame(enemyId)).setDepth(3),
      pile: this.scene.add.image(0, 0, leaf).setDepth(4).setVisible(false),
      helmet: this.scene.add.image(0, 0, gloopModFrame('helmet_large')).setDepth(5).setTint(0xe6f3ff).setVisible(false),
      cover: 0,
      hop: null,
      left: false,
      lastX: -1e9,
    };
    this.pieces.set(uid, piece);
    return piece;
  }

  /** Turn this frame's boss events into hops and bursts. */
  private react(world: World): void {
    for (const event of world.events) {
      if (event.type === 'enemyPopped' && world.enemiesById.get(event.enemyId)?.boss) this.celebrate(event);
      if (event.type !== 'bossMove') continue;
      if (event.move === 'hop') {
        const piece = this.pieces.get(event.uid);
        if (piece) piece.hop = { fromX: event.x, fromY: event.y, toX: event.toX, toY: event.toY, start: world.time };
      } else if (event.move === 'shed') {
        this.shed(event);
      } else if (event.move === 'reveal') {
        this.leaves(event);
      } else if (event.move === 'phase') {
        this.helmetBreak(event);
      }
    }
  }

  private add(key: string, x: number, y: number, size: number, bit: Omit<Bit, 'image' | 'total'>): void {
    const image = this.scene.add.image(x, y, key).setDepth(7).setDisplaySize(size, size);
    this.bits.push({ ...bit, image, total: bit.life });
  }

  /** Little berries hop out of Big Berry. */
  private shed(event: Extract<SimEvent, { type: 'bossMove' }>): void {
    for (let n = 0; n < 3; n++) {
      const side = n - 1;
      this.add(gloopFrame('berry', 'idle', 0), event.x, event.y, 46, {
        vx: side * 130 + (scatter(n, event.uid) - 0.5) * 40,
        vy: -240 - scatter(n, 2) * 80,
        gravity: 700,
        spin: side * 4,
        life: 0.6,
      });
    }
  }

  /** The leaf pile bursts away when the boss pops out. */
  private leaves(event: Extract<SimEvent, { type: 'bossMove' }>): void {
    if (this.effects() <= 0) return;
    const key = this.scene.textures.exists(kitFrame('autumn_leaves')) ? kitFrame('autumn_leaves') : kitFrame('bush_round');
    const count = Math.max(4, particleCount(this.effects()) * 2);
    for (let n = 0; n < count; n++) {
      const angle = (n / count) * Math.PI * 2 + scatter(n, 5);
      this.add(key, event.x, event.y, 44, {
        vx: Math.cos(angle) * (160 + scatter(n, 6) * 100),
        vy: Math.sin(angle) * 120 - 200,
        gravity: 600,
        spin: (scatter(n, 7) - 0.5) * 10,
        life: 0.75,
      });
    }
  }

  /** King Jelly's helmet pops off in a burst of confetti. */
  private helmetBreak(event: Extract<SimEvent, { type: 'bossMove' }>): void {
    this.add(gloopModFrame('helmet_large'), event.x, event.y - 70, 120, { vx: 90, vy: -380, gravity: 900, spin: 6, life: 1.1 });
    this.confetti(event.x, event.y - 40, 3, 340, 1.0);
  }

  /** A big confetti burst when a boss pops. */
  private celebrate(event: Extract<SimEvent, { type: 'enemyPopped' }>): void {
    this.confetti(event.x, event.y, 8, 420, 1.3);
  }

  private confetti(x: number, y: number, perBit: number, speed: number, life: number): void {
    const bits = particleCount(this.effects());
    if (bits === 0) return;
    const count = bits * perBit;
    this.burstCount += 1;
    for (let n = 0; n < count; n++) {
      const angle = scatter(n, this.burstCount) * Math.PI * 2;
      const power = 0.35 + scatter(n, this.burstCount + 9) * 0.65;
      this.add(confettiFrame(n % 6), x, y, 34 + scatter(n, 3) * 28, {
        vx: Math.cos(angle) * speed * power,
        vy: Math.sin(angle) * speed * power - speed * 0.5,
        gravity: 500,
        spin: (scatter(n, 4) - 0.5) * 12,
        life: life * (0.7 + scatter(n, 8) * 0.5),
      });
    }
  }

  private stepBits(): void {
    const dt = 1 / 60;
    for (let n = this.bits.length - 1; n >= 0; n--) {
      const bit = this.bits[n];
      if (!bit) continue;
      bit.life -= dt;
      bit.vy += bit.gravity * dt;
      bit.image.x += bit.vx * dt;
      bit.image.y += bit.vy * dt;
      bit.image.rotation += bit.spin * dt;
      bit.image.setAlpha(Math.max(0, Math.min(1, (bit.life / bit.total) * 2)));
      if (bit.life <= 0) {
        bit.image.destroy();
        this.bits.splice(n, 1);
      }
    }
  }
}
