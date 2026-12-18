import type Phaser from 'phaser';
import { bossPicture, confettiFrame, gloopFrame, gloopModFrame, kitFrame } from '../art';
import { particleCount } from '../fx';
import { entryFade } from './actors';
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
/** How fast a shell closes and opens, in shell per second. */
const SHELL_RATE = 6;
/** Seconds a healing flash lasts. */
const HEAL_FLASH = 0.5;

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
  /** 0 = open, 1 = pulled all the way into its shell (Shell Shock). */
  shell: number;
  /** Seconds left of the green flash after a heal (Petal Puff). */
  heal: number;
  /** Seconds until the next puff of dust while rolling (Rocky Roll). */
  dust: number;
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
  tint?: number;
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
  /** Shells, speed streaks and rings are drawn here, cleared every frame. */
  private readonly fx: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: Phaser.Scene) {
    this.fx = scene.add.graphics();
    this.fx.setDepth(4);
  }

  /** True for an enemy this view draws, so the gloop view skips it. */
  static draws(world: World, index: number): boolean {
    return world.enemyList[world.enemies.type[index]!]!.boss !== undefined;
  }

  sync(world: World): void {
    this.react(world);
    const live = new Set<number>();
    const pool = world.enemies;
    const wobbleOn = this.effects() > 0;
    this.fx.clear();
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
      const shelled = def.boss?.move === 'shell' && pool.bossActive[index] === 1;
      piece.shell = Math.min(1, Math.max(0, piece.shell + (shelled ? 1 : -1) * SHELL_RATE * (1 / 60)));
      const dashing = def.boss?.move === 'dash' && pool.bossActive[index] === 1;
      if (dashing) {
        // Rolling: stretched out along the road.
        squashX *= 1.14;
        squashY *= 0.88;
      }
      const swing = wobbleOn ? Math.sin(world.time * 3 + uid * 1.7) * 0.04 : 0;
      // Sized from the picture itself, so the fallback gloop comes out as big as a real boss.
      const base = (def.radius * BOSS_SIZE) / Math.max(piece.body.frame.height, BOSS_PX * 0.25);
      const grow = (1 - 0.5 * piece.cover) * (1 - 0.18 * piece.shell);
      piece.body.setPosition(x, y + def.radius * 0.1 * piece.shell);
      piece.body.setScale(base * grow * squashX * (1 + swing) * (piece.left ? -1 : 1), base * grow * squashY * (1 - swing));
      piece.body.setAlpha((piece.cover >= 1 ? 0 : 1 - piece.cover * 0.6) * entryFade(pool.distance[index]!));
      if (piece.heal > 0) {
        piece.heal = Math.max(0, piece.heal - 1 / 60);
        const dim = 255 - Math.round(70 * (piece.heal / HEAL_FLASH));
        piece.body.setTint((dim << 16) | (255 << 8) | dim);
      } else if (piece.body.isTinted) {
        piece.body.clearTint();
      }
      if (piece.shell > 0) this.drawShell(x, y + def.radius * 0.1 * piece.shell, def.radius, piece.shell, world.time);
      if (dashing) this.dashFx(world, piece, x, y, def.radius, def.boss?.move === 'dash' ? def.boss.dashSpeedMult : 1);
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
      body: this.scene.add.image(0, 0, bossPicture(this.scene.textures, enemyId)).setDepth(3),
      pile: this.scene.add.image(0, 0, leaf).setDepth(4).setVisible(false),
      helmet: this.scene.add.image(0, 0, gloopModFrame('helmet_large')).setDepth(5).setTint(enemyId === 'storm_squish' ? 0xffe082 : 0xe6f3ff).setVisible(false),
      cover: 0,
      shell: 0,
      heal: 0,
      dust: 0,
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
        this.shed(event, world);
      } else if (event.move === 'heal') {
        this.healBurst(event, world.time);
      } else if (event.move === 'dash') {
        this.dust(event.x, event.y, 6);
      } else if (event.move === 'shell') {
        this.confetti(event.x, event.y - 30, 1, 160, 0.6);
      } else if (event.move === 'reveal') {
        this.leaves(event);
      } else if (event.move === 'phase') {
        this.helmetBreak(event);
      }
    }
  }

  private add(key: string, x: number, y: number, size: number, bit: Omit<Bit, 'image' | 'total'>): void {
    const image = this.scene.add.image(x, y, key).setDepth(7).setDisplaySize(size, size);
    if (bit.tint !== undefined) image.setTint(bit.tint);
    this.bits.push({ ...bit, image, total: bit.life });
  }

  /** Little gloops hop out of a shedding boss (Big Berry's berries, Spore Splat's limes). */
  private shed(event: Extract<SimEvent, { type: 'bossMove' }>, world: World): void {
    const boss = world.enemiesById.get(event.enemyId)?.boss;
    const gloop = boss?.move === 'shed' ? boss.gloop : 'berry';
    for (let n = 0; n < 3; n++) {
      const side = n - 1;
      this.add(gloopFrame(gloop, 'idle', 0), event.x, event.y, 46, {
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

  /** Shell Shock pulled in: a big pink spiral shell over the jelly, and a pulsing ring that says nothing can hurt it. */
  private drawShell(x: number, y: number, radius: number, shell: number, time: number): void {
    const g = this.fx;
    const r = radius * (0.5 + 0.7 * shell);
    g.fillStyle(0x6b3f86, 0.35 * shell);
    g.fillEllipse(x + r * 0.08, y + r * 0.7, r * 2.1, r * 0.5);
    g.fillStyle(0xf3a6c9, shell);
    g.fillCircle(x, y, r);
    g.fillStyle(0xfbc9df, shell);
    g.fillCircle(x - r * 0.12, y - r * 0.14, r * 0.82);
    g.lineStyle(Math.max(4, r * 0.09), 0xc45a93, shell);
    // A spiral, drawn as short arcs that grow outward.
    let lastX = x;
    let lastY = y;
    for (let step = 1; step <= 36; step++) {
      const turn = step / 36;
      const angle = turn * Math.PI * 5;
      const reach = r * 0.84 * turn;
      const px = x + Math.cos(angle) * reach;
      const py = y + Math.sin(angle) * reach;
      if (step > 1) g.lineBetween(lastX, lastY, px, py);
      lastX = px;
      lastY = py;
    }
    g.lineStyle(Math.max(4, r * 0.06), 0xffffff, 0.8 * shell);
    g.beginPath();
    g.arc(x, y, r * 0.93, Math.PI * 1.1, Math.PI * 1.5);
    g.strokePath();
    // The shield ring: it pulses, so a child sees "not now".
    const pulse = 0.5 + 0.5 * Math.sin(time * 8);
    g.lineStyle(7, 0xffffff, (0.45 + 0.4 * pulse) * shell);
    g.strokeCircle(x, y, r * (1.12 + 0.06 * pulse));
  }

  /** Petal Puff heals: a little ring of green-gold sparkles rises off it, and the body flashes. */
  private healBurst(event: Extract<SimEvent, { type: 'bossMove' }>, time: number): void {
    const piece = this.pieces.get(event.uid);
    if (piece) piece.heal = HEAL_FLASH;
    if (this.effects() <= 0) return;
    const count = Math.max(6, particleCount(this.effects()) * 2);
    for (let n = 0; n < count; n++) {
      const angle = (n / count) * Math.PI * 2 + scatter(n, time);
      this.add(confettiFrame(n % 6), event.x + Math.cos(angle) * 52, event.y + Math.sin(angle) * 36, 30, {
        vx: Math.cos(angle) * 40,
        vy: -120 - scatter(n, 11) * 80,
        gravity: -40,
        spin: (scatter(n, 12) - 0.5) * 6,
        life: 0.9,
        tint: n % 2 === 0 ? 0xb2ff59 : 0xfff176,
      });
    }
  }

  /** Little clouds of dust kicked up behind a rolling boss. */
  private dust(x: number, y: number, count: number): void {
    if (this.effects() <= 0) return;
    for (let n = 0; n < count; n++) {
      this.add(confettiFrame(0), x + (scatter(n, x) - 0.5) * 60, y + 54, 26 + scatter(n, 3) * 18, {
        vx: (scatter(n, 4) - 0.5) * 180,
        vy: -40 - scatter(n, 5) * 80,
        gravity: 260,
        spin: 0,
        life: 0.5,
        tint: 0xd9b382,
      });
    }
  }

  /** Rocky Roll rolling: speed streaks behind it and a puff of dust every so often. */
  private dashFx(world: World, piece: Piece, x: number, y: number, radius: number, mult: number): void {
    const dir = piece.left ? 1 : -1; // streaks trail behind the way it faces
    const g = this.fx;
    g.lineStyle(7, 0xffffff, 0.6);
    for (let n = 0; n < 4; n++) {
      const dy = (n - 1.5) * radius * 0.32;
      const length = radius * (0.9 + 0.35 * (n % 2)) * Math.min(1.6, mult / 3);
      g.lineBetween(x + dir * radius * 0.7, y + dy, x + dir * (radius * 0.7 + length), y + dy);
    }
    piece.dust -= 1 / 60;
    if (piece.dust <= 0) {
      piece.dust = 0.1;
      this.dust(x, y, 1);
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
