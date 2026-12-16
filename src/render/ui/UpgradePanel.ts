import Phaser from 'phaser';
import type { TargetMode, TowerDef, UpgradeDef } from '../../data/schema';
import { friendFrame } from '../art';
import { sellRefund } from '../../sim/stats';
import { priceOf } from '../../sim/systems/economy';
import { canBuyUpgrade } from '../../sim/upgrades';
import type { TowerState } from '../../sim/types';
import type { World } from '../../sim/world';
import { drawLockIcon, drawSeedIcon, drawSellIcon, drawTargetModeIcon, drawUpgradeIcon, upgradeIconKind } from './icons';
import type { UpgradeIconKind } from './icons';
import { PANEL_HEADER, SELL_BOX, TARGET_BOX, upgradeBox } from './layout';

const HOLD_SECONDS = 0.6;
const ORDER: readonly TargetMode[] = ['first', 'last', 'close', 'strong'];
const LABEL: Record<TargetMode, string> = {
  first: 'First',
  last: 'Last',
  close: 'Close',
  strong: 'Strong',
};

export interface UpgradeFace {
  title: string;
  price: number | null;
  filled: number;
  maxed: boolean;
  locked: boolean;
  buyable: boolean;
}

/** What one path button shows. Paths are 0, 1, 2. */
export function upgradeFace(
  tiers: readonly [number, number, number],
  path: 0 | 1 | 2,
  upgrades: readonly Pick<UpgradeDef, 'path' | 'tier' | 'name' | 'cost'>[],
  priceMult: number,
  seeds: number,
): UpgradeFace {
  const filled = tiers[path];
  if (filled >= 3) {
    return { title: 'MAX', price: null, filled: 3, maxed: true, locked: false, buyable: false };
  }
  const nextTier = (filled + 1) as 1 | 2 | 3;
  const upgrade = upgrades.find((entry) => entry.path === path && entry.tier === nextTier);
  const locked = !canBuyUpgrade({ tiers }, path, nextTier);
  const price = upgrade ? priceOf(upgrade.cost, { priceMult }) : null;
  const buyable = !locked && price !== null && seeds >= price;
  return {
    title: upgrade?.name ?? 'Locked',
    price,
    filled,
    maxed: false,
    locked,
    buyable,
  };
}

/** Which picture a path button shows: the next upgrade's, or a star when maxed. */
export function upgradeIconFor(
  tiers: readonly [number, number, number],
  path: 0 | 1 | 2,
  upgrades: readonly Pick<UpgradeDef, 'path' | 'tier' | 'effects'>[],
): UpgradeIconKind {
  const filled = tiers[path];
  if (filled >= 3) return 'star';
  const next = upgrades.find((entry) => entry.path === path && entry.tier === filled + 1);
  return next ? upgradeIconKind(next.effects) : 'power';
}

export function nextTarget(mode: TargetMode): TargetMode {
  const index = ORDER.indexOf(mode);
  return ORDER[(index + 1) % ORDER.length] ?? 'first';
}

interface PathButton {
  path: 0 | 1 | 2;
  root: Phaser.GameObjects.Container;
  plate: Phaser.GameObjects.Graphics;
  title: Phaser.GameObjects.Text;
  price: Phaser.GameObjects.Text;
  icon: Phaser.GameObjects.Graphics;
  seed: Phaser.GameObjects.Graphics;
  dots: Phaser.GameObjects.Graphics;
  lock: Phaser.GameObjects.Graphics;
  baseX: number;
  shake: number;
}

/** The panel that replaces the shop while a friend is selected. */
export class UpgradePanel {
  readonly root: Phaser.GameObjects.Container;
  private readonly face: Phaser.GameObjects.Image;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly targetText: Phaser.GameObjects.Text;
  private readonly targetIcon: Phaser.GameObjects.Graphics;
  private readonly paths: PathButton[] = [];
  private readonly sellText: Phaser.GameObjects.Text;
  private readonly sellFill: Phaser.GameObjects.Graphics;
  private holding = false;
  private held = 0;
  private uid = 0;

  constructor(scene: Phaser.Scene) {
    this.face = scene.add.image(56, 55, friendFrame('acorn_squirrel', 'base', 'idle', 0));
    this.face.setDisplaySize(90, 90);
    this.nameText = scene.add.text(108, 55, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '24px',
      color: '#24501a',
      wordWrap: { width: 110 },
    }).setOrigin(0, 0.5);

    const headerPlate = scene.add.graphics();
    this.paintPlate(headerPlate, PANEL_HEADER.w, PANEL_HEADER.h);
    const header = scene.add.container(PANEL_HEADER.x, PANEL_HEADER.y, [headerPlate, this.face, this.nameText]);

    this.targetIcon = scene.add.graphics();
    this.targetText = scene.add.text(104, TARGET_BOX.h / 2, 'First', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '26px',
      color: '#24501a',
    }).setOrigin(0, 0.5);
    const targetPlate = scene.add.graphics();
    this.paintPlate(targetPlate, TARGET_BOX.w, TARGET_BOX.h);
    const targetHit = this.hit(scene, TARGET_BOX.w, TARGET_BOX.h, () => this.cycleTarget());
    const target = scene.add.container(TARGET_BOX.x, TARGET_BOX.y, [
      targetPlate,
      this.targetIcon,
      this.targetText,
      targetHit,
    ]);

    for (const path of [0, 1, 2] as const) {
      this.paths.push(this.makePath(scene, path));
    }

    const sellPlate = scene.add.graphics();
    this.paintPlate(sellPlate, SELL_BOX.w, SELL_BOX.h);
    this.sellFill = scene.add.graphics();
    this.sellText = scene.add.text(160, SELL_BOX.h / 2, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '32px',
      color: '#24501a',
    }).setOrigin(0, 0.5);
    const sellIcons = scene.add.graphics();
    drawSellIcon(sellIcons, 48, SELL_BOX.h / 2);
    drawSeedIcon(sellIcons, 134, SELL_BOX.h / 2 + 4, 0.7);
    const sellHit = this.hit(scene, SELL_BOX.w, SELL_BOX.h, () => this.beginSell());
    sellHit.on('pointerup', () => this.endSell());
    sellHit.on('pointerout', () => this.endSell());
    const sell = scene.add.container(SELL_BOX.x, SELL_BOX.y, [sellPlate, this.sellFill, sellIcons, this.sellText, sellHit]);

    this.root = scene.add.container(0, 0, [header, target, sell, ...this.paths.map((row) => row.root)]);
    this.root.setDepth(17);
    this.root.setVisible(false);
  }

  sync(world: World, tower: TowerState): void {
    this.uid = tower.uid;
    const def = world.towersById.get(tower.towerId);
    if (!def) return;
    this.face.setTexture(friendFrame(def.id, 'base', 'idle', 0));
    this.nameText.setText(def.name);
    this.targetText.setText(LABEL[tower.targetMode]);
    this.drawTargetIcon(tower.targetMode);
    this.sellText.setText(String(sellRefund(tower.paid)));
    for (const row of this.paths) this.paintPath(world, def, tower, row);
  }

  tick(world: World, dt: number): void {
    if (!this.root.visible) this.endSell();
    if (this.holding) {
      this.held += dt;
      this.drawHold();
      if (this.held >= HOLD_SECONDS) this.sell(world);
    }
    for (const row of this.paths) {
      if (row.shake <= 0) {
        row.root.x = row.baseX;
        continue;
      }
      row.shake = Math.max(0, row.shake - dt);
      row.root.x = row.baseX + Math.sin(row.shake * 50) * 8;
    }
  }

  private cycleTarget(): void {
    const world = this.worldOf();
    const tower = world?.towers.find((entry) => entry.uid === this.uid);
    if (!world || !tower) return;
    world.dispatch({ type: 'setTargetMode', towerUid: tower.uid, mode: nextTarget(tower.targetMode) });
  }

  private buy(path: 0 | 1 | 2): void {
    const world = this.worldOf();
    const tower = world?.towers.find((entry) => entry.uid === this.uid);
    const def = tower ? world?.towersById.get(tower.towerId) : undefined;
    if (!world || !tower || !def) return;
    const face = upgradeFace(tower.tiers, path, def.upgrades, world.priceMult, world.seeds);
    if (!face.buyable) {
      const row = this.paths.find((entry) => entry.path === path);
      if (row) row.shake = 0.35;
      return;
    }
    world.dispatch({ type: 'upgradeTower', towerUid: tower.uid, path });
  }

  private beginSell(): void {
    const world = this.worldOf();
    if (!world) return;
    if (world.difficultyId === 'normal') {
      this.holding = true;
      this.held = 0;
      return;
    }
    this.sell(world);
  }

  private endSell(): void {
    this.holding = false;
    this.held = 0;
    this.sellFill.clear();
  }

  private sell(world: World): void {
    const uid = this.uid;
    this.endSell();
    world.dispatch({ type: 'sellTower', towerUid: uid });
  }

  private paintPath(world: World, def: TowerDef, tower: TowerState, row: PathButton): void {
    const face = upgradeFace(tower.tiers, row.path, def.upgrades, world.priceMult, world.seeds);
    row.title.setText(face.maxed ? 'MAX' : face.title);
    row.price.setText(face.maxed ? '' : face.price === null ? '' : String(face.price));
    row.root.setAlpha(face.buyable || face.maxed ? 1 : 0.45);
    row.lock.setVisible(face.locked);
    row.icon.clear();
    drawUpgradeIcon(row.icon, upgradeIconFor(tower.tiers, row.path, def.upgrades), 62, 50, 36);
    row.seed.setVisible(!face.maxed && face.price !== null);
    row.dots.clear();
    const nextTier = tower.tiers[row.path] + 1;
    const teachesSight = def.upgrades.some(
      (entry) =>
        entry.path === row.path &&
        entry.tier >= nextTier &&
        entry.effects.some((effect) => effect.stat === 'seesSneaky' && effect.value === true),
    );
    if (teachesSight) {
      row.dots.fillStyle(0xf4c430, 1);
      row.dots.fillCircle(212, 12, 8);
      row.dots.fillStyle(0xffffff, 1);
      row.dots.fillCircle(212, 12, 3);
    }
    for (let n = 0; n < 3; n++) {
      const x = 128 + n * 24;
      if (n < face.filled) {
        row.dots.fillStyle(0x2e7d32, 1);
        row.dots.fillCircle(x, 76, 8);
      } else {
        row.dots.lineStyle(3, 0x2e7d32, 1);
        row.dots.strokeCircle(x, 76, 8);
      }
    }
  }

  private makePath(scene: Phaser.Scene, path: 0 | 1 | 2): PathButton {
    const box = upgradeBox(path);
    const plate = scene.add.graphics();
    this.paintPlate(plate, box.w, box.h);
    const icon = scene.add.graphics();
    const title = scene.add.text(12, 100, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '15px',
      color: '#24501a',
    }).setOrigin(0, 0.5);
    const seed = scene.add.graphics();
    drawSeedIcon(seed, 134, 38, 0.7);
    const price = scene.add.text(158, 36, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '30px',
      color: '#24501a',
    }).setOrigin(0, 0.5);
    const dots = scene.add.graphics();
    const lock = scene.add.graphics();
    drawLockIcon(lock, 186, 58);
    const hit = this.hit(scene, box.w, box.h, () => this.buy(path));
    const root = scene.add.container(box.x, box.y, [plate, icon, seed, title, price, dots, lock, hit]);
    return { path, root, plate, title, price, icon, seed, dots, lock, baseX: box.x, shake: 0 };
  }

  private drawHold(): void {
    const width = Math.min(1, this.held / HOLD_SECONDS) * (SELL_BOX.w - 16);
    this.sellFill.clear();
    this.sellFill.fillStyle(0x43a047, 0.45);
    this.sellFill.fillRoundedRect(8, 8, width, SELL_BOX.h - 16, 16);
  }

  private drawTargetIcon(mode: TargetMode): void {
    this.targetIcon.clear();
    drawTargetModeIcon(this.targetIcon, mode, 52, TARGET_BOX.h / 2);
  }

  private paintPlate(graphics: Phaser.GameObjects.Graphics, w: number, h: number): void {
    graphics.fillStyle(0xfff8e8, 1);
    graphics.fillRoundedRect(4, 4, w - 8, h - 8, 20);
    graphics.lineStyle(6, 0x2e7d32, 1);
    graphics.strokeRoundedRect(4, 4, w - 8, h - 8, 20);
  }

  private hit(scene: Phaser.Scene, w: number, h: number, onPress: () => void): Phaser.GameObjects.Rectangle {
    const zone = scene.add.rectangle(w / 2, h / 2, w, h, 0xffffff, 0.001);
    zone.setInteractive({ useHandCursor: false });
    zone.on('pointerdown', onPress);
    return zone;
  }

  private worldOf(): World | undefined {
    return this.root.scene.registry.get('world') as World | undefined;
  }
}
