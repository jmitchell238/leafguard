import Phaser from 'phaser';
import type { TargetMode, TowerDef, UpgradeDef } from '../../data/schema';
import { friendFrame } from '../art';
import { sellRefund } from '../../sim/stats';
import { priceOf } from '../../sim/systems/economy';
import { canBuyUpgrade } from '../../sim/upgrades';
import type { TowerState } from '../../sim/types';
import type { World } from '../../sim/world';
import { SEED_KEY, UpgradeIcon, glyphKey, targetModePart, upgradeIconKind } from './icons';
import type { UpgradeIconKind } from './icons';
import { contentOf, inkText, slice } from './menu';
import { centerGroup, opticalY, stackTops } from './place';
import { PANEL_HEADER, SELL_BOX, TARGET_BOX, upgradeBox } from './layout';
import type { HudLayout, HudSlot } from './layout';

const HOLD_SECONDS = 0.6;
/** Every plate shares two columns: a picture column on the left and a text column right of it. */
const ICON_CX = 62;
const TEXT_X = 108;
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
  title: Phaser.GameObjects.Text;
  price: Phaser.GameObjects.Text;
  icon: UpgradeIcon;
  seed: Phaser.GameObjects.Image;
  pips: Phaser.GameObjects.Image[];
  eye: Phaser.GameObjects.Image;
  lock: Phaser.GameObjects.Image;
  baseX: number;
  shake: number;
}

/** The panel that replaces the shop while a friend is selected. */
export class UpgradePanel {
  readonly root: Phaser.GameObjects.Container;
  private readonly face: Phaser.GameObjects.Image;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly targetText: Phaser.GameObjects.Text;
  private readonly targetIcon: Phaser.GameObjects.Image;
  private readonly paths: PathButton[] = [];
  private readonly sellText: Phaser.GameObjects.Text;
  private readonly sellAcorn: Phaser.GameObjects.Image;
  private readonly sellFill: Phaser.GameObjects.Graphics;
  private holding = false;
  private held = 0;
  private uid = 0;

  private readonly header: Phaser.GameObjects.Container;
  private readonly target: Phaser.GameObjects.Container;
  private readonly sell_: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, layout: HudLayout) {
    const head = contentOf('parchment', PANEL_HEADER.w, PANEL_HEADER.h);
    const headY = head.y + head.h / 2;
    this.face = scene.add.image(ICON_CX, headY, friendFrame('acorn_squirrel', 'base', 'idle', 0));
    this.face.setDisplaySize(80, 80);
    this.nameText = scene.add.text(TEXT_X, headY, '', inkText(24, { wordWrap: { width: 108 } })).setOrigin(0, 0.5);

    const headerPlate = this.plate(scene, PANEL_HEADER.w, PANEL_HEADER.h);
    const header = scene.add.container(0, 0, [headerPlate, this.face, this.nameText]);

    const tgt = contentOf('parchment', TARGET_BOX.w, TARGET_BOX.h);
    const tgtY = tgt.y + tgt.h / 2;
    this.targetIcon = scene.add.image(ICON_CX, tgtY, glyphKey('target')).setDisplaySize(56, 56);
    this.targetText = scene.add.text(TEXT_X, tgtY + opticalY(28), 'First', inkText(28)).setOrigin(0, 0.5);
    const targetPlate = this.plate(scene, TARGET_BOX.w, TARGET_BOX.h);
    const targetHit = this.hit(scene, TARGET_BOX.w, TARGET_BOX.h, () => this.cycleTarget());
    const target = scene.add.container(0, 0, [
      targetPlate,
      this.targetIcon,
      this.targetText,
      targetHit,
    ]);

    for (const path of [0, 1, 2] as const) {
      this.paths.push(this.makePath(scene, path));
    }

    const sellBox = contentOf('parchment', SELL_BOX.w, SELL_BOX.h);
    const sellY = sellBox.y + sellBox.h / 2;
    const sellPlate = this.plate(scene, SELL_BOX.w, SELL_BOX.h);
    this.sellFill = scene.add.graphics();
    this.sellText = scene.add.text(0, sellY + opticalY(34), '', inkText(34)).setOrigin(0, 0.5);
    const sellBasket = scene.add.image(ICON_CX, sellY, glyphKey('basket')).setDisplaySize(56, 56);
    this.sellAcorn = scene.add.image(0, sellY, SEED_KEY).setDisplaySize(34, 34);
    const sellHit = this.hit(scene, SELL_BOX.w, SELL_BOX.h, () => this.beginSell());
    sellHit.on('pointerup', () => this.endSell());
    sellHit.on('pointerout', () => this.endSell());
    const sell = scene.add.container(0, 0, [sellPlate, this.sellFill, sellBasket, this.sellAcorn, this.sellText, sellHit]);

    this.root = scene.add.container(0, 0, [header, target, sell, ...this.paths.map((row) => row.root)]);
    this.root.setDepth(17);
    this.root.setVisible(false);
    this.header = header;
    this.target = target;
    this.sell_ = sell;
    this.place(layout);
  }

  /** Put every part of the panel in its slot for this screen. */
  private place(layout: HudLayout): void {
    const put = (root: Phaser.GameObjects.Container, at: HudSlot): void => {
      root.setPosition(at.x, at.y);
      root.setScale(at.s);
    };
    put(this.header, layout.header);
    put(this.target, layout.target);
    put(this.sell_, layout.sell);
    this.paths.forEach((row, n) => {
      const at = layout.upgrades[n]!;
      put(row.root, at);
      row.baseX = at.x;
      row.shake = 0;
    });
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
    // Acorn and amount are one group, centered in the space right of the basket.
    const sellBox = contentOf('parchment', SELL_BOX.w, SELL_BOX.h);
    const free = ICON_CX + 40;
    const [acornX, textX] = centerGroup([34, this.sellText.width], 8, (free + sellBox.x + sellBox.w) / 2);
    this.sellAcorn.setX(acornX! + 17);
    this.sellText.setX(textX!);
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
    row.icon.show(upgradeIconFor(tower.tiers, row.path, def.upgrades), def.baseAttack.projectile);
    row.seed.setVisible(!face.maxed && face.price !== null);
    row.price.setVisible(!face.maxed && face.price !== null);
    const nextTier = tower.tiers[row.path] + 1;
    const teachesSight = def.upgrades.some(
      (entry) =>
        entry.path === row.path &&
        entry.tier >= nextTier &&
        entry.effects.some((effect) => effect.stat === 'seesSneaky' && effect.value === true),
    );
    row.eye.setVisible(teachesSight);
    row.pips.forEach((pip, n) => pip.setTexture(n < face.filled ? 'ui/star_on' : 'ui/star_off'));
  }

  private makePath(scene: Phaser.Scene, path: 0 | 1 | 2): PathButton {
    const box = upgradeBox(path);
    const plate = this.plate(scene, box.w, box.h);
    const c = contentOf('parchment', box.w, box.h);
    // Same rows on every path button: price, then stars, with the name along the bottom.
    const bandH = 22;
    const [priceTop, starTop] = stackTops(c.y, c.h - bandH, [30, 28], 6);
    const priceY = priceTop! + 15;
    const starY = starTop! + 14;
    const iconY = (priceTop! + starTop! + 28) / 2;
    const icon = new UpgradeIcon(scene, ICON_CX, iconY, 70);
    const title = scene.add.text(c.x + c.w / 2, c.y + c.h - bandH / 2 + opticalY(16), '', inkText(16)).setOrigin(0.5);
    const seed = scene.add.image(TEXT_X + 15, priceY, SEED_KEY).setDisplaySize(30, 30);
    const price = scene.add.text(TEXT_X + 38, priceY + opticalY(30), '', inkText(30)).setOrigin(0, 0.5);
    const pips = [0, 1, 2].map((n) =>
      scene.add.image(TEXT_X + 14 + n * 30, starY, 'ui/star_off').setDisplaySize(28, 28),
    );
    const eye = scene.add.image(ICON_CX + 30, iconY - 28, glyphKey('magnifier')).setDisplaySize(30, 30);
    const lock = scene.add.image(ICON_CX, iconY, glyphKey('lock')).setDisplaySize(44, 44);
    const hit = this.hit(scene, box.w, box.h, () => this.buy(path));
    const root = scene.add.container(0, 0, [plate, icon.root, seed, title, price, ...pips, eye, lock, hit]);
    return { path, root, title, price, icon, seed, pips, eye, lock, baseX: 0, shake: 0 };
  }

  private drawHold(): void {
    const width = Math.min(1, this.held / HOLD_SECONDS) * contentOf('parchment', SELL_BOX.w, SELL_BOX.h).w;
    this.sellFill.clear();
    this.sellFill.fillStyle(0x43a047, 0.45);
    const c = contentOf('parchment', SELL_BOX.w, SELL_BOX.h);
    this.sellFill.fillRoundedRect(c.x, c.y, width, c.h, 14);
  }

  private drawTargetIcon(mode: TargetMode): void {
    const part = targetModePart(mode);
    this.targetIcon.setTexture(part.key);
    this.targetIcon.clearTint();
  }

  /** A painted parchment card with leafy corners; the wood strip behind it is the frame. */
  private plate(scene: Phaser.Scene, w: number, h: number): Phaser.GameObjects.NineSlice {
    return slice(scene, 'parchment', 0, 0, w, h);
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
