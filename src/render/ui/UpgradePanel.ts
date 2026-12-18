import Phaser from 'phaser';
import type { TargetMode, TowerDef, UpgradeDef } from '../../data/schema';
import { friendFrame } from '../art';
import { sellRefund } from '../../sim/stats';
import { upgradePriceOf } from '../../sim/systems/economy';
import { canBuyUpgrade } from '../../sim/upgrades';
import type { TowerState } from '../../sim/types';
import type { World } from '../../sim/world';
import { speak } from '../../audio/speech';
import type { Settings } from '../../save/types';
import { SEED_KEY, UpgradeIcon, glyphKey, targetModePart, upgradeIconKind } from './icons';
import type { UpgradeIconKind } from './icons';
import { contentOf, inkText, slice } from './menu';
import { centerGroup, opticalY, stackTops } from './place';
import { PANEL_HEADER, SELL_BOX, TARGET_BOX, upgradeBox } from './layout';
import type { HudLayout, HudSlot } from './layout';
import { holdAdvance, holdIdle, holdProgress, holdRelease, holdStart } from './holdSell';
import type { HoldState } from './holdSell';
import { clearTap, rowKey, tapRow, twoTapStart } from './twoTap';
import type { TwoTapState } from './twoTap';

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
  upgradeMult: number,
  seeds: number,
): UpgradeFace {
  const filled = tiers[path];
  if (filled >= 3) {
    return { title: 'MAX', price: null, filled: 3, maxed: true, locked: false, buyable: false };
  }
  const nextTier = (filled + 1) as 1 | 2 | 3;
  const upgrade = upgrades.find((entry) => entry.path === path && entry.tier === nextTier);
  const locked = !canBuyUpgrade({ tiers }, path, nextTier);
  const price = upgrade ? upgradePriceOf(upgrade.cost, { upgradeMult }) : null;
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
  glow: Phaser.GameObjects.Graphics;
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
  private hold: HoldState = holdIdle();
  private uid = 0;
  /** The friend whose name was last spoken; 0 while the panel is closed. */
  private openedUid = 0;
  private tap: TwoTapState = twoTapStart();
  private readonly preview: Phaser.GameObjects.Container;
  private readonly previewIcon: UpgradeIcon;
  private glowClock = 0;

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

    // The aim choice is hidden for a child. Its slot shows the picked upgrade's picture, big.
    this.previewIcon = new UpgradeIcon(scene, TARGET_BOX.w / 2, TARGET_BOX.h / 2, 96);
    const previewPlate = this.plate(scene, TARGET_BOX.w, TARGET_BOX.h);
    this.preview = scene.add.container(0, 0, [previewPlate, this.previewIcon.root]);
    this.preview.setVisible(false);

    for (const path of [0, 1, 2] as const) {
      this.paths.push(this.makePath(scene, path));
    }

    const sellBox = contentOf('parchment', SELL_BOX.w, SELL_BOX.h);
    const sellY = sellBox.y + sellBox.h / 2;
    const sellPlate = this.plate(scene, SELL_BOX.w, SELL_BOX.h);
    this.sellFill = scene.add.graphics();
    this.sellFill.setPosition(ICON_CX, sellY);
    this.sellText = scene.add.text(0, sellY + opticalY(34), '', inkText(34)).setOrigin(0, 0.5);
    const sellBasket = scene.add.image(ICON_CX, sellY, glyphKey('basket')).setDisplaySize(56, 56);
    this.sellAcorn = scene.add.image(0, sellY, SEED_KEY).setDisplaySize(34, 34);
    const sellHit = this.hit(scene, SELL_BOX.w, SELL_BOX.h, () => this.beginSell());
    sellHit.on('pointerup', () => this.releaseSell());
    sellHit.on('pointerout', () => this.releaseSell());
    const sell = scene.add.container(0, 0, [sellPlate, this.sellFill, sellBasket, this.sellAcorn, this.sellText, sellHit]);

    this.root = scene.add.container(0, 0, [header, target, this.preview, sell, ...this.paths.map((row) => row.root)]);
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
    put(this.preview, layout.target);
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
    if (this.openedUid !== tower.uid) {
      this.openedUid = tower.uid;
      this.tap = clearTap();
      this.endSell();
      speak(def.say);
    }
    const aim = this.showAim();
    this.target.setVisible(aim);
    this.face.setTexture(friendFrame(def.id, 'base', 'idle', 0));
    this.nameText.setText(def.name);
    this.targetText.setText(LABEL[tower.targetMode]);
    this.drawTargetIcon(tower.targetMode);
    this.sellText.setText(String(sellRefund(tower.paid, world.sellRate)));
    // Acorn and amount are one group, centered in the space right of the basket.
    const sellBox = contentOf('parchment', SELL_BOX.w, SELL_BOX.h);
    const free = ICON_CX + 40;
    const [acornX, textX] = centerGroup([34, this.sellText.width], 8, (free + sellBox.x + sellBox.w) / 2);
    this.sellAcorn.setX(acornX! + 17);
    this.sellText.setX(textX!);
    for (const row of this.paths) this.paintPath(world, def, tower, row);
    this.paintPreview(def, tower);
  }

  /** Speak the friend's name from the tap that opened the panel; sync then skips its own speaking. */
  announce(uid: number, say: string | undefined): void {
    if (this.openedUid === uid) return;
    this.openedUid = uid;
    this.tap = clearTap();
    if (say) speak(say);
  }

  private showAim(): boolean {
    const settings = this.root.scene.registry.get('settings') as Settings | undefined;
    return settings?.showAimChoice === true;
  }

  /** The picked row's effect picture, big, in the slot the aim choice would use. */
  private paintPreview(def: TowerDef, tower: TowerState): void {
    const picked = this.paths.find((row) => this.tap.selected === rowKey(tower.uid, row.path, tower.tiers[row.path] + 1));
    if (!picked) {
      this.tap = clearTap();
      this.preview.setVisible(false);
      return;
    }
    this.previewIcon.show(upgradeIconFor(tower.tiers, picked.path, def.upgrades), def.baseAttack.projectile);
    this.preview.setVisible(!this.showAim());
  }

  tick(world: World, dt: number): void {
    if (!this.root.visible) {
      this.endSell();
      this.openedUid = 0;
      this.tap = clearTap();
      this.preview.setVisible(false);
    }
    if (this.hold.holding) {
      const step = holdAdvance(this.hold, dt);
      this.hold = step.state;
      if (step.done) this.sell(world);
      else this.drawHold();
    }
    this.glowClock += dt;
    const pulse = 0.6 + 0.4 * Math.sin(this.glowClock * 8);
    for (const row of this.paths) {
      const picked = this.tap.selected !== null && this.tap.selected.startsWith(`${this.uid}:${row.path}:`);
      row.glow.setVisible(picked);
      if (picked) row.glow.setAlpha(pulse);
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
    const face = upgradeFace(tower.tiers, path, def.upgrades, world.upgradeMult, world.seeds);
    const row = this.paths.find((entry) => entry.path === path);
    if (face.maxed) {
      this.tap = clearTap();
      return;
    }
    const next = def.upgrades.find((entry) => entry.path === path && entry.tier === tower.tiers[path] + 1);
    const step = tapRow(this.tap, rowKey(tower.uid, path, tower.tiers[path] + 1));
    this.tap = step.state;
    if (step.action === 'select') {
      if (next) speak(next.say);
      return;
    }
    if (!face.buyable) {
      if (row) row.shake = 0.35;
      return;
    }
    world.dispatch({ type: 'upgradeTower', towerUid: tower.uid, path });
  }

  private beginSell(): void {
    if (!this.worldOf()) return;
    this.hold = holdStart();
    this.drawHold();
  }

  /** Let go of the basket. A quick tap only says how to sell. */
  private releaseSell(): void {
    const step = holdRelease(this.hold);
    this.endSell();
    if (step.quick) speak('Hold to sell!');
  }

  private endSell(): void {
    this.hold = holdIdle();
    this.sellFill.clear();
  }

  private sell(world: World): void {
    const uid = this.uid;
    this.endSell();
    world.dispatch({ type: 'sellTower', towerUid: uid });
  }

  private paintPath(world: World, def: TowerDef, tower: TowerState, row: PathButton): void {
    const face = upgradeFace(tower.tiers, row.path, def.upgrades, world.upgradeMult, world.seeds);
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
    // Same rows on every path button: the picture on the left, price then stars on the right. No words.
    const [priceTop, starTop] = stackTops(c.y, c.h, [30, 28], 6);
    const priceY = priceTop! + 15;
    const starY = starTop! + 14;
    const iconY = (priceTop! + starTop! + 28) / 2;
    const icon = new UpgradeIcon(scene, ICON_CX, iconY, 84);
    const glow = scene.add.graphics();
    glow.lineStyle(8, 0xffc107, 1);
    glow.strokeRoundedRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4, 14);
    glow.setVisible(false);
    const seed = scene.add.image(TEXT_X + 15, priceY, SEED_KEY).setDisplaySize(30, 30);
    const price = scene.add.text(TEXT_X + 38, priceY + opticalY(30), '', inkText(30)).setOrigin(0, 0.5);
    const pips = [0, 1, 2].map((n) =>
      scene.add.image(TEXT_X + 14 + n * 30, starY, 'ui/star_off').setDisplaySize(28, 28),
    );
    const eye = scene.add.image(ICON_CX + 30, iconY - 28, glyphKey('magnifier')).setDisplaySize(30, 30);
    const lock = scene.add.image(ICON_CX, iconY, glyphKey('lock')).setDisplaySize(44, 44);
    const hit = this.hit(scene, box.w, box.h, () => this.buy(path));
    const root = scene.add.container(0, 0, [plate, icon.root, seed, price, ...pips, eye, lock, glow, hit]);
    return { path, root, glow, price, icon, seed, pips, eye, lock, baseX: 0, shake: 0 };
  }

  /** A ring around the basket that fills as the hold goes on. */
  private drawHold(): void {
    const amount = holdProgress(this.hold);
    const pen = this.sellFill;
    pen.clear();
    pen.lineStyle(10, 0xffffff, 0.5);
    pen.strokeCircle(0, 0, 44);
    if (amount <= 0) return;
    pen.lineStyle(10, 0x43a047, 1);
    pen.beginPath();
    pen.arc(0, 0, 44, -Math.PI / 2, -Math.PI / 2 + amount * Math.PI * 2, false);
    pen.strokePath();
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
