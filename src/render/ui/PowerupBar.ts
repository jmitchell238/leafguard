import Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import type { PowerupDef } from '../../data/powerups';
import type { World } from '../../sim/world';
import { powerupKey } from './icons';
import type { HudLayout } from './layout';
import { POWERUP_SIZE, BACKPACK_SIZE } from './layout';
import { inkText, slice } from './menu';

interface Button {
  id: string;
  root: Phaser.GameObjects.Container;
  icon: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.NineSlice;
  badge: Phaser.GameObjects.Container;
  count: Phaser.GameObjects.Text;
  dot: Phaser.GameObjects.Arc;
  shown: number;
  shake: number;
}

/**
 * The backpack button (bottom-left) and the row of big power-up pictures it opens.
 * Pure drawing and hit tests: what a tap means is decided by the scene that owns it.
 */
export class PowerupBar {
  readonly root: Phaser.GameObjects.Container;
  private readonly buttons: Button[] = [];
  private readonly backpack: Phaser.GameObjects.Container;
  private readonly backpackGlow: Phaser.GameObjects.NineSlice;
  private readonly snail: Phaser.GameObjects.Image;
  private open = false;
  /** The big picture of the chosen power-up, shown where the row opens while it is previewed. */
  private readonly chip: Phaser.GameObjects.Container;
  private readonly chipIcon: Phaser.GameObjects.Image;
  private previewing = false;
  private readonly pulseHz: number;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly lay: HudLayout,
    items: readonly PowerupDef[],
    onBackpack: () => void,
    onUse: (id: string) => void,
    pulseHz = 1.5,
    onChip: () => void = () => undefined,
  ) {
    this.pulseHz = pulseHz;
    this.root = scene.add.container(0, 0).setDepth(13);

    const b = lay.backpack;
    this.backpackGlow = slice(scene, 'frame', -10, -10, BACKPACK_SIZE + 20, BACKPACK_SIZE + 20).setTint(0xffd24a).setVisible(false);
    const frame = slice(scene, 'frame', 0, 0, BACKPACK_SIZE, BACKPACK_SIZE);
    const pic = scene.add.image(BACKPACK_SIZE / 2, BACKPACK_SIZE / 2, powerupKey('backpack')).setDisplaySize(84, 84);
    this.snail = scene.add.image(BACKPACK_SIZE - 14, 14, powerupKey('snail_shell')).setDisplaySize(52, 52).setVisible(false);
    const hit = scene.add.rectangle(BACKPACK_SIZE / 2, BACKPACK_SIZE / 2, BACKPACK_SIZE, BACKPACK_SIZE, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => {
      audioBus.play('tap');
      onBackpack();
    });
    this.backpack = scene.add.container(b.x, b.y, [this.backpackGlow, frame, pic, this.snail, hit]).setScale(b.s);
    this.root.add(this.backpack);

    items.forEach((item, n) => {
      const at = lay.powerups[n]!;
      const glow = slice(scene, 'frame', -10, -10, POWERUP_SIZE + 20, POWERUP_SIZE + 20).setTint(0xffd24a).setVisible(false);
      const plate = slice(scene, 'frame', 0, 0, POWERUP_SIZE, POWERUP_SIZE);
      const icon = scene.add.image(POWERUP_SIZE / 2, POWERUP_SIZE / 2, powerupKey(item.id)).setDisplaySize(90, 90);
      const dot = scene.add.circle(0, 0, 25, 0xfff3d0).setStrokeStyle(5, 0x4a2a12);
      const count = scene.add.text(0, 2, '', inkText(30)).setOrigin(0.5);
      const badge = scene.add.container(POWERUP_SIZE - 20, POWERUP_SIZE - 20, [dot, count]);
      const area = scene.add.rectangle(POWERUP_SIZE / 2, POWERUP_SIZE / 2, POWERUP_SIZE, POWERUP_SIZE, 0xffffff, 0.001);
      area.setInteractive({ useHandCursor: false });
      area.on('pointerdown', () => onUse(item.id));
      const root = scene.add.container(at.x, at.y, [glow, plate, icon, badge, area]).setScale(at.s).setVisible(false);
      this.root.add(root);
      this.buttons.push({ id: item.id, root, icon, glow, badge, count, dot, shown: -1, shake: 0 });
    });

    const first = lay.powerups[0]!;
    const chipGlow = slice(scene, 'frame', -14, -14, POWERUP_SIZE + 28, POWERUP_SIZE + 28).setTint(0xffd24a);
    const chipPlate = slice(scene, 'frame', 0, 0, POWERUP_SIZE, POWERUP_SIZE);
    this.chipIcon = scene.add.image(POWERUP_SIZE / 2, POWERUP_SIZE / 2, powerupKey('seed_rain')).setDisplaySize(96, 96);
    this.chip = scene.add.container(first.x + first.w / 2, first.y + first.h / 2, [chipGlow, chipPlate, this.chipIcon]).setVisible(false);
    const chipHit = scene.add.rectangle(0, 0, POWERUP_SIZE, POWERUP_SIZE, 0xffffff, 0.001);
    chipHit.setInteractive({ useHandCursor: false });
    chipHit.on('pointerdown', () => onChip());
    this.chip.add(chipHit);
    chipGlow.setPosition(-POWERUP_SIZE / 2 - 14, -POWERUP_SIZE / 2 - 14);
    chipPlate.setPosition(-POWERUP_SIZE / 2, -POWERUP_SIZE / 2);
    this.chipIcon.setPosition(0, 0);
    this.root.add(this.chip);
  }

  isOpen(): boolean {
    return this.open;
  }

  setOpen(open: boolean): void {
    this.open = open;
    for (const button of this.buttons) button.root.setVisible(open);
  }

  /** Gold glow on one power-up (Golden Acorn waiting for a friend), or none. The backpack glows with it. */
  setActive(id: string | null): void {
    for (const button of this.buttons) button.glow.setVisible(button.id === id);
    this.backpackGlow.setVisible(id !== null);
  }

  /** Show the chosen power-up as one big pulsing picture (and close the row), or hide it with null. */
  setPreview(id: string | null): void {
    this.previewing = id !== null;
    this.chip.setVisible(id !== null);
    if (id !== null) {
      this.chipIcon.setTexture(powerupKey(id));
      this.setOpen(false);
    }
    this.setActive(id);
  }

  /** The picture of one power-up in the row, so the scene can grey it. */
  iconOf(id: string): Phaser.GameObjects.Image | undefined {
    return this.buttons.find((entry) => entry.id === id)?.icon;
  }

  /** A quick bounce of the backpack button (an earned power-up just landed in it). */
  bounceBackpack(): void {
    const s = this.lay.backpack.s;
    this.scene.tweens.add({ targets: this.backpack, scale: s * 1.3, duration: 130, yoyo: true, onComplete: () => this.backpack.setScale(s) });
  }

  shake(id: string): void {
    const button = this.buttons.find((entry) => entry.id === id);
    if (button) button.shake = 0.35;
  }

  /** Counts, greyed pictures at 0, the shake after a refused tap, and the snail mark while Snail Shell lasts. */
  sync(world: World, dt: number): void {
    for (const button of this.buttons) {
      const have = world.backpack[button.id] ?? 0;
      if (have !== button.shown) {
        button.shown = have;
        button.count.setText(String(have));
        // Two or three digits: a wider dot and smaller digits so the number stays inside it.
        const long = String(have).length >= 3;
        button.dot.setScale(long ? 1.55 : 1, 1);
        button.count.setFontSize(long ? 24 : 30);
        button.icon.setTint(have > 0 ? 0xffffff : 0x777777);
        button.root.setAlpha(have > 0 ? 1 : 0.55);
      }
      const base = this.lay.powerups[this.buttons.indexOf(button)]!.x;
      if (button.shake > 0) {
        button.shake = Math.max(0, button.shake - dt);
        button.root.x = base + Math.sin(button.shake * 50) * 10;
      } else button.root.x = base;
    }
    this.snail.setVisible(world.time < world.snailUntil);
    if (this.previewing) {
      const beat = 0.5 + 0.5 * Math.sin((this.chip.scene.time.now / 1000) * Math.PI * 2 * this.pulseHz);
      this.chip.setScale(this.lay.powerups[0]!.s * (1.08 + 0.14 * beat));
    }
  }

  /** True when a world point is over the backpack or (while open) the row. Board taps there must be ignored. */
  covers(x: number, y: number): boolean {
    const b = this.lay.backpack;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return true;
    if (this.previewing) {
      const a = this.lay.powerups[0]!;
      const c = this.lay.powerups[2]!;
      return x >= a.x - 10 && x <= c.x + c.w && y >= a.y - 10 && y <= a.y + a.h;
    }
    if (!this.open) return false;
    const first = this.lay.powerups[0]!;
    const last = this.lay.powerups[this.lay.powerups.length - 1]!;
    return x >= first.x && x <= last.x + last.w && y >= first.y && y <= first.y + first.h;
  }
}

