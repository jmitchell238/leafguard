import Phaser from 'phaser';
import type { PowerupsData } from '../../data/powerups';
import { previewTargets } from '../../sim/systems/powerups';
import type { World } from '../../sim/world';
import { HAND_KEY, SEED_KEY, glyphKey, powerupKey } from './icons';
import { woodText } from './menu';

const GOLD = 0xffd24a;
const SNAIL_BLUE = 0x4fc3f7;
const LEAF_GREEN = 0x66e06a;
const DEPTH = 21;

export interface Point {
  x: number;
  y: number;
}

/** Where things are on screen, set by the scene each time it draws. */
export interface FxAnchors {
  seed: Point;
  heart: Point;
  /** The big picture of the chosen power-up (bottom-left). */
  chip: Point;
  /** Where the snail countdown sits near the top. */
  snail: Point;
  /** The HUD scale, so halos sized in design units fit. */
  scale: number;
  bounceSeeds: () => void;
  bounceHearts: () => void;
}

/** True while Sparkles is turned all the way off. Pictures that explain the item stay; the extra flying bits go. */
function effectsOff(scene: Phaser.Scene): boolean {
  return Number(scene.registry.get('effectsScale') ?? 100) <= 0;
}

/**
 * Everything that shows a child what a power-up will do (preview) and that it happened (big effect).
 * Pictures and numbers only, no reading. Drawn in the Hud scene over the board. Looks only: it reads the sim, never changes it.
 */
export class PowerupFx {
  private readonly pen: Phaser.GameObjects.Graphics;
  private readonly snailPen: Phaser.GameObjects.Graphics;
  private readonly snailIcon: Phaser.GameObjects.Image;
  private readonly hands: Phaser.GameObjects.Image[] = [];
  private readonly plus: Phaser.GameObjects.Text;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly data: PowerupsData,
    private readonly anchors: FxAnchors,
  ) {
    this.pen = scene.add.graphics().setDepth(16);
    this.snailPen = scene.add.graphics().setDepth(DEPTH);
    this.snailIcon = scene.add.image(anchors.snail.x, anchors.snail.y, powerupKey('snail_shell')).setDisplaySize(84, 84).setDepth(DEPTH).setVisible(false);
    this.plus = scene.add.text(0, 0, '', woodText(48)).setOrigin(0.5).setDepth(DEPTH).setVisible(false);
  }

  /** The soft pulse (0 to 1) that every preview uses. */
  private pulse(): number {
    return 0.5 + 0.5 * Math.sin((this.scene.time.now / 1000) * Math.PI * 2 * this.data.fx.previewPulseHz);
  }

  /** Draw what the chosen power-up will touch. Call every frame while previewing; `null` clears it. */
  drawPreview(world: World, id: string | null, pickedFriend: number | null): void {
    const pen = this.pen;
    pen.clear();
    let handCount = 0;
    this.plus.setVisible(false);
    if (id) {
      const item = this.data.items.find((entry) => entry.id === id);
      const pulse = this.pulse();
      if (item?.effect === 'popAll') this.ringGloops(world, previewTargets(world, id), LEAF_GREEN, pulse);
      else if (item?.effect === 'slow') {
        this.tintPath(world);
        this.ringGloops(world, previewTargets(world, id), SNAIL_BLUE, pulse);
      } else if (item?.effect === 'seeds') this.showPlus(`+${item.amount}`, this.anchors.seed, pulse);
      else if (item?.effect === 'hearts') this.showPlus(`+${item.amount}`, this.anchors.heart, pulse);
      else if (item?.effect === 'maxFriend') handCount = this.glowFriends(world, previewTargets(world, id), pickedFriend, pulse);
    }
    this.hands.forEach((hand, n) => hand.setVisible(n < handCount));
  }

  /** A pulsing ring on every gloop that will be affected. Bosses (not in `uids`) get none; A boss that will not be affected is dimmed instead. */
  private ringGloops(world: World, uids: readonly number[], color: number, pulse: number): void {
    const pool = world.enemies;
    const hit = new Set(uids);
    for (const index of pool.aliveIndices) {
      const x = pool.x[index]!;
      const y = pool.y[index]!;
      const def = world.enemyList[pool.type[index]!]!;
      const r = (def.isBlimp ? 110 : Math.max(56, def.radius * 2.2)) + pulse * 10;
      if (hit.has(pool.uid[index]!)) {
        this.pen.fillStyle(color, 0.18 + 0.14 * pulse);
        this.pen.fillCircle(x, y, r);
        this.pen.lineStyle(9, color, 0.75 + 0.25 * pulse);
        this.pen.strokeCircle(x, y, r);
        this.pen.lineStyle(4, 0xffffff, 0.7);
        this.pen.strokeCircle(x, y, r - 8);
      } else if (def.boss) {
        // A boss is not affected: a dim grey look, not a bright ring.
        this.pen.fillStyle(0x000000, 0.25);
        this.pen.fillCircle(x, y, r);
      }
    }
  }

  /** A soft blue wash along every road. */
  private tintPath(world: World): void {
    for (const path of world.paths) {
      this.pen.lineStyle(86, SNAIL_BLUE, 0.2);
      this.pen.beginPath();
      for (let d = 0; d <= path.length; d += 30) {
        const [x, y] = path.pointAt(d);
        if (d === 0) this.pen.moveTo(x, y);
        else this.pen.lineTo(x, y);
      }
      this.pen.strokePath();
    }
  }

  private showPlus(text: string, at: Point, pulse: number): void {
    // Floats beside the counter, bobbing, with a gold halo on the counter itself.
    this.pen.lineStyle(10, GOLD, 0.6 + 0.4 * pulse);
    const k = this.anchors.scale;
    this.pen.strokeRoundedRect(at.x - 50 * k, at.y - 44 * k, 220 * k, 88 * k, 24 * k);
    this.plus.setText(text).setPosition(at.x + 190 * k, at.y - (12 + pulse * 14) * k).setScale(k * (1 + pulse * 0.15)).setVisible(true);
  }

  /** Every friend that can gain from the item glows gold and bounces a pointing hand. Returns how many hands are in use. */
  private glowFriends(world: World, uids: readonly number[], picked: number | null, pulse: number): number {
    let used = 0;
    for (const uid of uids) {
      const tower = world.towers.find((entry) => entry.uid === uid);
      if (!tower) continue;
      const reach = (world.towersById.get(tower.towerId)?.footprint ?? 28) + 22;
      const chosen = picked === uid;
      this.pen.lineStyle(chosen ? 14 : 10, GOLD, 0.45 + 0.4 * pulse);
      this.pen.strokeCircle(tower.x, tower.y, reach);
      this.pen.fillStyle(GOLD, (chosen ? 0.4 : 0.22) * (0.6 + 0.4 * pulse));
      this.pen.fillCircle(tower.x, tower.y, reach);
      let hand = this.hands[used];
      if (!hand) {
        hand = this.scene.add.image(0, 0, HAND_KEY).setDisplaySize(96, 96 * (246 / 420)).setDepth(DEPTH).setAngle(90);
        this.hands.push(hand);
      }
      hand.setPosition(tower.x, tower.y - 105 - pulse * 24);
      used += 1;
    }
    return used;
  }

  /** The snail countdown near the top while the shell lasts: a ring that empties as the 10 seconds run out. */
  drawSnail(world: World): void {
    const pen = this.snailPen;
    pen.clear();
    const slow = this.data.items.find((entry) => entry.effect === 'slow');
    const left = world.snailUntil - world.time;
    const on = slow?.effect === 'slow' && left > 0;
    this.snailIcon.setVisible(on);
    if (!on || slow?.effect !== 'slow') return;
    const { x, y } = this.anchors.snail;
    const share = Math.max(0, Math.min(1, left / slow.seconds));
    pen.fillStyle(0x0b3d5c, 0.55);
    pen.fillCircle(x, y, 62);
    pen.lineStyle(14, SNAIL_BLUE, 1);
    pen.beginPath();
    pen.arc(x, y, 56, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share, false);
    pen.strokePath();
    // Blue ring on a slowed boss (bosses are painted elsewhere, so they get a ring instead of a tint).
    const pool = world.enemies;
    for (const index of pool.aliveIndices) {
      const def = world.enemyList[pool.type[index]!]!;
      if (!def.boss) continue;
      pen.lineStyle(8, SNAIL_BLUE, 0.8);
      pen.strokeCircle(pool.x[index]!, pool.y[index]!, Math.max(80, def.radius * 2));
    }
  }

  /** A power-up earned at x,y: its picture pops out, bobs, then flies into the backpack button, which bounces. */
  playEarned(id: string, from: Point, to: Point, onLand: () => void): void {
    const scene = this.scene;
    const total = this.data.fx.earnMs;
    const image = scene.add.image(from.x, from.y, powerupKey(id)).setDisplaySize(30, 30).setDepth(DEPTH + 1);
    scene.tweens.add({ targets: image, displayWidth: 130, displayHeight: 130, y: from.y - 70, duration: total * 0.3, ease: 'Back.easeOut' });
    scene.tweens.add({ targets: image, y: from.y - 95, duration: total * 0.2, delay: total * 0.3, yoyo: true, ease: 'Sine.easeInOut' });
    scene.tweens.add({
      targets: image,
      x: to.x,
      y: to.y,
      displayWidth: 60,
      displayHeight: 60,
      delay: total * 0.7,
      duration: total * 0.3 + 200,
      ease: 'Quad.easeIn',
      onComplete: () => {
        image.destroy();
        onLand();
      },
    });
  }

  /** The tap that refuses: grey the picture for a moment. The scene shakes it. */
  refuseGrey(image: Phaser.GameObjects.Image): void {
    image.setTint(0x555555);
    this.scene.time.delayedCall(this.data.fx.refuseGreyMs, () => {
      if (image.active) image.clearTint();
    });
  }

  /** Called the moment a power-up is used. Flies, pours, sweeps, and bounces. */
  playUse(id: string, view: { left: number; right: number; top: number }, world: World): void {
    const item = this.data.items.find((entry) => entry.id === id);
    if (!item) return;
    const fx = this.data.fx;
    const lots = !effectsOff(this.scene);
    if (item.effect === 'seeds') {
      const count = lots ? fx.seedIcons : 3;
      for (let n = 0; n < count; n++) {
        const startX = view.left + 120 + Math.random() * (view.right - view.left - 700);
        const image = this.scene.add.image(startX, view.top - 40, SEED_KEY).setDisplaySize(52, 52).setDepth(DEPTH);
        const midY = view.top + 160 + Math.random() * 260;
        this.scene.tweens.add({
          targets: image,
          y: midY,
          duration: fx.flyMs * 0.5,
          delay: n * 45,
          ease: 'Bounce.easeOut',
          onComplete: () => this.flyTo(image, this.anchors.seed, fx.flyMs * 0.6, n === count - 1 ? this.anchors.bounceSeeds : undefined),
        });
      }
    } else if (item.effect === 'hearts') {
      const count = lots ? fx.heartIcons : 2;
      for (let n = 0; n < count; n++) {
        const image = this.scene.add.image(this.anchors.chip.x, this.anchors.chip.y, glyphKey('heart')).setDisplaySize(64, 64).setDepth(DEPTH);
        const angle = -Math.PI / 2 + (n - (count - 1) / 2) * 0.5;
        this.scene.tweens.add({
          targets: image,
          x: image.x + Math.cos(angle) * 220,
          y: image.y + Math.sin(angle) * 220,
          duration: fx.flyMs * 0.4,
          delay: n * 90,
          ease: 'Back.easeOut',
          onComplete: () => this.flyTo(image, this.anchors.heart, fx.flyMs * 0.7, n === count - 1 ? this.anchors.bounceHearts : undefined),
        });
      }
    } else if (item.effect === 'popAll') {
      this.sweepLeaves(world, lots);
    }
  }

  private flyTo(image: Phaser.GameObjects.Image, at: Point, ms: number, done?: () => void): void {
    this.scene.tweens.add({
      targets: image,
      x: at.x,
      y: at.y,
      scale: image.scale * 0.5,
      duration: ms,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        image.destroy();
        done?.();
      },
    });
  }

  /** A whirl of leaves runs along the roads from the left of the screen to the right. */
  private sweepLeaves(world: World, lots: boolean): void {
    const fx = this.data.fx;
    const spots: Point[] = [];
    for (const path of world.paths) {
      for (let d = 0; d <= path.length; d += 40) {
        const [x, y] = path.pointAt(d);
        spots.push({ x, y });
      }
    }
    if (spots.length === 0) return;
    spots.sort((a, b) => a.x - b.x);
    const count = lots ? fx.stormLeaves : Math.max(4, Math.round(fx.stormLeaves / 5));
    const minX = spots[0]!.x;
    const spanX = Math.max(1, spots[spots.length - 1]!.x - minX);
    for (let n = 0; n < count; n++) {
      const spot = spots[Math.floor((n / count) * spots.length)]!;
      const delay = ((spot.x - minX) / spanX) * fx.stormMs * 0.7;
      const leaf = this.scene.add.image(spot.x - 140, spot.y, powerupKey('leaf_storm')).setDisplaySize(72, 72).setDepth(DEPTH).setAlpha(0);
      const turn = n % 2 === 0 ? 1 : -1;
      this.scene.tweens.add({
        targets: leaf,
        x: spot.x + 200,
        y: spot.y - 90 * turn,
        angle: 540 * turn,
        alpha: { from: 1, to: 0 },
        scale: { from: leaf.scale, to: leaf.scale * 1.3 },
        delay,
        duration: fx.stormMs * 0.5,
        ease: 'Sine.easeInOut',
        onStart: () => leaf.setAlpha(1),
        onComplete: () => leaf.destroy(),
      });
    }
  }
}
