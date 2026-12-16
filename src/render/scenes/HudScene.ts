import Phaser from 'phaser';
import { audioBus } from '../../audio/audio';
import type { Settings } from '../../save/types';
import { friendFrame } from '../art';
import { MOD_SNEAKY } from '../../sim/pools';
import { canPlace } from '../../sim/systems/commands';
import { priceOf } from '../../sim/systems/economy';
import type { World } from '../../sim/world';
import {
  BACK_BOX,
  CONFIRM_SIZE,
  HEARTS_BOX,
  PAUSE_BOX,
  PLAY_BOX,
  ROUND_BOX,
  SEEDS_BOX,
  shopCardBox,
} from '../ui/layout';
import { UpgradePanel } from '../ui/UpgradePanel';
import { HelpHand, markTutorialDone } from '../ui/HelpHand';
import { helpStartStep } from '../ui/helpSteps';
import type { SaveData } from '../../save/types';

const DRAG_START = 36;
const CREAM = 0xfff8e8;
const GREEN = 0x2e7d32;
const GOLD = 0xf4c430;

interface Card {
  id: string;
  root: Phaser.GameObjects.Container;
  plate: Phaser.GameObjects.Graphics;
  price: Phaser.GameObjects.Text;
  baseX: number;
  shake: number;
}

interface Ghost {
  x: number;
  y: number;
  dragging: boolean;
}

/** Shop, counters, and the Play button. Drawn over the meadow. */
export class HudScene extends Phaser.Scene {
  private world!: World;
  private cards: Card[] = [];
  private seedsText!: Phaser.GameObjects.Text;
  private heartsText!: Phaser.GameObjects.Text;
  private heartsRoot!: Phaser.GameObjects.Container;
  private roundText!: Phaser.GameObjects.Text;
  private playPlate!: Phaser.GameObjects.Graphics;
  private playMark!: Phaser.GameObjects.Graphics;
  private pickedId: string | null = null;
  private pressed: { id: string; x: number; y: number } | null = null;
  private ghostPoint: Ghost | null = null;
  private ghostImage!: Phaser.GameObjects.Image;
  private ghostRange!: Phaser.GameObjects.Graphics;
  private checkRoot!: Phaser.GameObjects.Container;
  private cancelRoot!: Phaser.GameObjects.Container;
  private seenHearts = 0;
  private heartShake = 0;
  private fast = false;
  private panel!: UpgradePanel;
  private playRoot!: Phaser.GameObjects.Container;
  private pauseRoot!: Phaser.GameObjects.Container;
  private backRoot!: Phaser.GameObjects.Container;
  private hintPlate!: Phaser.GameObjects.Graphics;
  private hintText!: Phaser.GameObjects.Text;
  private help: HelpHand | null = null;

  constructor() {
    super({ key: 'Hud', active: false });
  }

  create(): void {
    const world = this.registry.get('world') as World | undefined;
    if (!world) throw new Error('Hud: world was not ready');
    this.world = world;
    this.seenHearts = world.hearts;
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');

    this.drawBanner();
    this.drawHint();
    this.drawShopFrame();
    this.drawCounters();
    this.drawPause();
    this.drawPlay();
    this.drawCards();
    this.drawBack();
    this.drawGhost();
    this.panel = new UpgradePanel(this);
    const save = this.registry.get('save') as SaveData | undefined;
    const start = helpStartStep(save?.tutorialDone ?? true, world.round);
    if (start !== 'done') {
      this.help = new HelpHand(this, start, () => markTutorialDone(this.registry));
    }

    this.input.on('pointerdown', () => audioBus.unlock());
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.onMove(pointer));
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => this.onUp(pointer));
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onBoard(pointer));
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.panel.tick(this.world, dt);
    this.syncSelection();
    this.refreshCards();
    this.refreshPlay();
    this.refreshGhost();
    this.stepShake(dt);
    this.floatPops();
    this.playSounds();
    this.refreshHint();
    this.updateHelp();
    this.applyButtonSize();
    this.world.events.length = 0;
  }

  /** Turn what the player has done into help events. */
  private updateHelp(): void {
    const help = this.help;
    if (!help) return;
    if (!help.active) {
      this.help = null;
      return;
    }
    help.send(this.pickedId !== null ? 'selectCard' : 'clearPick');
    if (this.world.towers.length > 0) help.send('placed');
    if (this.world.phase === 'running') help.send('roundStarted');
  }

  private drawBanner(): void {
    const banner = this.add.graphics();
    banner.fillStyle(CREAM, 0.92);
    banner.fillRoundedRect(12, 8, 700, 94, 24);
    banner.lineStyle(6, GREEN, 1);
    banner.strokeRoundedRect(12, 8, 700, 94, 24);
    banner.setDepth(12);
  }

  private drawHint(): void {
    this.hintPlate = this.add.graphics().setDepth(15);
    this.hintText = this.add.text(40, 128, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '28px',
      color: '#24501a',
      wordWrap: { width: 1000 },
    }).setDepth(16);
  }

  private refreshHint(): void {
    const settings = this.registry.get('settings') as Settings | undefined;
    const hintsOn = settings?.gameHints !== false;
    let line = '';
    if (hintsOn && this.world.phase === 'running') {
      const round = this.world.source.rounds.find((entry) => entry.round === this.world.round);
      if (round?.hint) line = round.hint;
      const hidden = this.world.enemies.aliveIndices.some((index) => (this.world.enemies.mods[index]! & MOD_SNEAKY) !== 0);
      const sees = this.world.towers.some((tower) => tower.attack.seesSneaky);
      if (hidden && !sees) {
        line = 'See-through gloops sneak by. Upgrade the squirrel to Keen Eyes, or the penguin to Bright Ring.';
      }
    }
    this.hintText.setText(line);
    this.hintPlate.clear();
    if (!line) return;
    this.hintPlate.fillStyle(CREAM, 0.95);
    this.hintPlate.fillRoundedRect(20, 112, 1080, 88, 18);
    this.hintPlate.lineStyle(4, GREEN, 1);
    this.hintPlate.strokeRoundedRect(20, 112, 1080, 88, 18);
  }

  private drawShopFrame(): void {
    const frame = this.add.graphics();
    frame.fillStyle(0xf3ead2, 0.96);
    frame.fillRect(1360, 0, 240, 1200);
    frame.lineStyle(8, 0x6b4428, 1);
    frame.lineBetween(1360, 0, 1360, 1200);
    frame.setDepth(12);
  }

  private drawCounters(): void {
    const seedsIcon = this.add.graphics().setDepth(14);
    seedsIcon.fillStyle(0x8d6e63, 1);
    seedsIcon.fillEllipse(SEEDS_BOX.x + 36, SEEDS_BOX.y + 40, 44, 36);
    seedsIcon.fillStyle(0x6d4c41, 1);
    seedsIcon.fillEllipse(SEEDS_BOX.x + 36, SEEDS_BOX.y + 28, 28, 16);
    this.seedsText = this.add.text(SEEDS_BOX.x + 70, SEEDS_BOX.y + 40, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '48px',
      color: '#24501a',
    }).setOrigin(0, 0.5).setDepth(15);

    this.heartsRoot = this.add.container(HEARTS_BOX.x, HEARTS_BOX.y).setDepth(14);
    const heart = this.add.graphics();
    heart.fillStyle(0xe53935, 1);
    heart.fillCircle(28, 28, 16);
    heart.fillCircle(52, 28, 16);
    heart.fillTriangle(14, 34, 66, 34, 40, 68);
    this.heartsRoot.add(heart);
    this.heartsText = this.add.text(78, 40, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '48px',
      color: '#24501a',
    }).setOrigin(0, 0.5);
    this.heartsRoot.add(this.heartsText);

    this.roundText = this.add.text(ROUND_BOX.x + 8, ROUND_BOX.y + 45, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '32px',
      color: '#3e2723',
    }).setOrigin(0, 0.5).setDepth(15);
  }

  private drawPause(): void {
    const plate = this.add.graphics();
    plate.fillStyle(GREEN, 1);
    plate.fillRoundedRect(0, 0, PAUSE_BOX.w, PAUSE_BOX.h, 26);
    plate.fillStyle(CREAM, 1);
    plate.fillRoundedRect(32, 28, 14, 54, 4);
    plate.fillRoundedRect(64, 28, 14, 54, 4);
    const root = this.add.container(PAUSE_BOX.x, PAUSE_BOX.y, plate).setDepth(16);
    this.pauseRoot = root;
    const hit = this.add.rectangle(PAUSE_BOX.w / 2, PAUSE_BOX.h / 2, PAUSE_BOX.w, PAUSE_BOX.h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    root.add(hit);
    hit.on('pointerdown', () => this.pause());
  }

  private drawPlay(): void {
    this.playPlate = this.add.graphics();
    this.playMark = this.add.graphics();
    const root = this.add.container(PLAY_BOX.x, PLAY_BOX.y, [this.playPlate, this.playMark]).setDepth(16);
    this.playRoot = root;
    const hit = this.add.rectangle(PLAY_BOX.w / 2, PLAY_BOX.h / 2, PLAY_BOX.w, PLAY_BOX.h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    root.add(hit);
    hit.on('pointerdown', () => this.onPlay());
  }

  private drawBack(): void {
    const plate = this.add.graphics();
    plate.fillStyle(CREAM, 1);
    plate.fillRoundedRect(4, 4, BACK_BOX.w - 8, BACK_BOX.h - 8, 22);
    plate.lineStyle(6, GREEN, 1);
    plate.strokeRoundedRect(4, 4, BACK_BOX.w - 8, BACK_BOX.h - 8, 22);
    const leaf = this.add.image(52, BACK_BOX.h / 2, 'ui/btn_back').setDisplaySize(84, 84).setFlipX(true);
    const label = this.add.text(100, BACK_BOX.h / 2, 'Back', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '40px',
      color: '#6b3e1f',
    }).setOrigin(0, 0.5);
    const hit = this.add.rectangle(BACK_BOX.w / 2, BACK_BOX.h / 2, BACK_BOX.w, BACK_BOX.h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => {
      this.registry.set('rangeUid', 0);
    });
    this.backRoot = this.add.container(BACK_BOX.x, BACK_BOX.y, [plate, leaf, label, hit]).setDepth(18);
    this.backRoot.setVisible(false);
  }

  private drawCards(): void {
    const towers = this.world.source.towers.slice(0, 5);
    towers.forEach((tower, index) => {
      const box = shopCardBox(index);
      const plate = this.add.graphics();
      const face = this.add.image(72, box.h / 2, friendFrame(tower.id, 'base', 'idle', 0));
      face.setDisplaySize(118, 118);
      const price = this.add.text(128, box.h / 2, '', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '40px',
        color: '#24501a',
      }).setOrigin(0, 0.5);
      const hit = this.add.rectangle(box.w / 2, box.h / 2, box.w, box.h, 0xffffff, 0.001);
      hit.setInteractive({ useHandCursor: false });
      const root = this.add.container(box.x, box.y, [plate, face, price, hit]).setDepth(16);
      hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.pressCard(tower.id, pointer));
      this.cards.push({ id: tower.id, root, plate, price, baseX: box.x, shake: 0 });
    });
  }

  private drawGhost(): void {
    this.ghostRange = this.add.graphics().setDepth(18);
    this.ghostImage = this.add.image(0, 0, friendFrame('acorn_squirrel', 'base', 'idle', 0)).setDepth(19).setVisible(false);
    this.checkRoot = this.mark(0x43a047, true);
    this.cancelRoot = this.mark(0xe53935, false);
    this.checkRoot.setVisible(false);
    this.cancelRoot.setVisible(false);
  }

  private mark(color: number, check: boolean): Phaser.GameObjects.Container {
    const plate = this.add.graphics();
    plate.fillStyle(color, 1);
    plate.fillCircle(CONFIRM_SIZE / 2, CONFIRM_SIZE / 2, CONFIRM_SIZE / 2 - 4);
    plate.lineStyle(8, 0xffffff, 1);
    if (check) {
      plate.beginPath();
      plate.moveTo(28, 56);
      plate.lineTo(48, 76);
      plate.lineTo(84, 34);
      plate.strokePath();
    } else {
      plate.beginPath();
      plate.moveTo(32, 32);
      plate.lineTo(78, 78);
      plate.moveTo(78, 32);
      plate.lineTo(32, 78);
      plate.strokePath();
    }
    const hit = this.add.rectangle(CONFIRM_SIZE / 2, CONFIRM_SIZE / 2, CONFIRM_SIZE, CONFIRM_SIZE, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    const root = this.add.container(0, 0, [plate, hit]).setDepth(22);
    root.setSize(CONFIRM_SIZE, CONFIRM_SIZE);
    hit.on('pointerdown', () => {
      if (check) this.confirmGhost();
      else this.clearPick();
    });
    return root;
  }

  private blocked(): boolean {
    return (
      this.scene.isActive('Pause') ||
      this.scene.isActive('Settings') ||
      this.scene.isActive('Victory') ||
      this.scene.isActive('Defeat')
    );
  }

  private pressCard(id: string, pointer: Phaser.Input.Pointer): void {
    if (this.blocked()) return;
    const price = this.priceOf(id);
    if (this.world.seeds < price) {
      const card = this.cards.find((entry) => entry.id === id);
      if (card) card.shake = 0.35;
      return;
    }
    this.pressed = { id, x: pointer.worldX, y: pointer.worldY };
  }

  private onMove(pointer: Phaser.Input.Pointer): void {
    if (!this.pressed || !pointer.isDown) return;
    const dx = pointer.worldX - this.pressed.x;
    const dy = pointer.worldY - this.pressed.y;
    if (dx * dx + dy * dy < DRAG_START * DRAG_START) return;
    this.pickedId = this.pressed.id;
    this.ghostPoint = { x: pointer.worldX, y: pointer.worldY, dragging: true };
    this.registry.set('rangeUid', 0);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    if (this.ghostPoint?.dragging) {
      this.ghostPoint = { x: pointer.worldX, y: pointer.worldY, dragging: true };
      if (this.placement() === 'drag') this.confirmGhost();
      else if (this.ghostPoint) this.ghostPoint.dragging = false;
      this.pressed = null;
      return;
    }
    if (this.pressed) {
      if (this.placement() === 'confirm') {
        this.pickedId = this.pressed.id;
        this.ghostPoint = null;
      }
      this.pressed = null;
    }
  }

  private onBoard(pointer: Phaser.Input.Pointer): void {
    if (this.blocked() || this.pressed) return;
    if (pointer.worldX >= 1360 || pointer.worldY < 100) return;
    if (this.overMark(pointer.worldX, pointer.worldY)) return;
    if (this.help?.overSkip(pointer.worldX, pointer.worldY)) return;
    if (this.pickedId) {
      this.ghostPoint = { x: pointer.worldX, y: pointer.worldY, dragging: false };
      this.registry.set('rangeUid', 0);
      return;
    }
    const tower = this.towerAt(pointer.worldX, pointer.worldY);
    this.registry.set('rangeUid', tower?.uid ?? 0);
  }

  private confirmGhost(): void {
    if (!this.pickedId || !this.ghostPoint) return;
    if (!this.spotOk()) {
      if (!this.ghostPoint.dragging) return;
      this.clearPick();
      return;
    }
    const result = this.world.dispatch({
      type: 'placeTower',
      towerId: this.pickedId,
      x: this.ghostPoint.x,
      y: this.ghostPoint.y,
    });
    if (result.ok && result.towerUid !== undefined) this.registry.set('rangeUid', result.towerUid);
    this.clearPick();
  }

  private clearPick(): void {
    this.pickedId = null;
    this.ghostPoint = null;
    this.pressed = null;
  }

  private onPlay(): void {
    if (this.blocked()) return;
    if (this.world.phase === 'victory' || this.world.phase === 'defeat') return;
    if (this.world.phase !== 'running') {
      this.world.dispatch({ type: 'setSpeed', speed: 1 });
      this.fast = false;
      this.world.dispatch({ type: 'startRound' });
      return;
    }
    this.fast = !this.fast;
    this.world.dispatch({ type: 'setSpeed', speed: this.fast ? 3 : 1 });
  }

  private pause(): void {
    if (this.blocked()) return;
    const running = this.world.phase === 'running';
    this.registry.set('pausedRound', running);
    this.registry.set('resumeSpeed', running && this.world.speed === 3 ? 3 : 1);
    if (running) this.world.dispatch({ type: 'setSpeed', speed: 0 });
    this.input.enabled = false;
    this.scene.launch('Pause');
  }

  private syncSelection(): void {
    const uid = Number(this.registry.get('rangeUid') ?? 0);
    const tower = this.world.towers.find((entry) => entry.uid === uid);
    if (uid !== 0 && !tower) this.registry.set('rangeUid', 0);
    const open = Boolean(tower) && this.pickedId === null;
    for (const card of this.cards) card.root.setVisible(!open);
    this.panel.root.setVisible(open);
    this.backRoot.setVisible(open);
    if (open && tower) this.panel.sync(this.world, tower);
  }

  private refreshCards(): void {
    for (const card of this.cards) {
      const price = this.priceOf(card.id);
      card.price.setText(String(price));
      const poor = this.world.seeds < price;
      card.root.setAlpha(poor ? 0.4 : 1);
      card.plate.clear();
      card.plate.fillStyle(CREAM, 1);
      card.plate.fillRoundedRect(4, 4, 202, 142, 22);
      const picked = card.id === this.pickedId;
      card.plate.lineStyle(picked ? 10 : 6, picked ? GOLD : GREEN, 1);
      card.plate.strokeRoundedRect(4, 4, 202, 142, 22);
    }
  }

  private refreshPlay(): void {
    const running = this.world.phase === 'running';
    const over = this.world.phase === 'victory' || this.world.phase === 'defeat';
    this.playPlate.clear();
    this.playPlate.fillStyle(over ? 0x9e9e9e : this.fast && running ? 0xef6c00 : 0x43a047, 1);
    this.playPlate.fillRoundedRect(8, 8, PLAY_BOX.w - 16, PLAY_BOX.h - 16, 36);
    this.playMark.clear();
    this.playMark.fillStyle(0xffffff, 1);
    if (running && this.fast) {
      this.playMark.fillTriangle(48, 48, 48, 142, 100, 95);
      this.playMark.fillTriangle(100, 48, 100, 142, 152, 95);
    } else if (running) {
      this.playMark.fillTriangle(58, 48, 58, 142, 118, 95);
      this.playMark.fillTriangle(112, 48, 112, 142, 168, 95);
    } else {
      this.playMark.fillTriangle(70, 42, 70, 148, 150, 95);
    }
    this.seedsText.setText(String(this.world.seeds));
    this.heartsText.setText(String(this.world.hearts));
    this.roundText.setText(`${this.world.round} / ${this.world.lastRound}`);
    if (this.world.hearts < this.seenHearts) this.heartShake = 0.4;
    this.seenHearts = this.world.hearts;
  }

  private refreshGhost(): void {
    const show = this.pickedId !== null && this.ghostPoint !== null;
    const confirm = this.placement() === 'confirm';
    this.ghostImage.setVisible(show);
    this.ghostRange.clear();
    this.checkRoot.setVisible(show && confirm && !this.ghostPoint?.dragging);
    this.cancelRoot.setVisible(show && confirm && !this.ghostPoint?.dragging);
    if (!show || !this.pickedId || !this.ghostPoint) return;
    const tower = this.world.towersById.get(this.pickedId);
    if (!tower) return;
    const ok = this.spotOk();
    this.ghostImage.setTexture(friendFrame(tower.id, 'base', 'idle', 0));
    this.ghostImage.setPosition(this.ghostPoint.x, this.ghostPoint.y);
    this.ghostImage.setDisplaySize(128, 128);
    this.ghostImage.setAlpha(0.75);
    this.ghostImage.setTint(ok ? 0xffffff : 0xff8a80);
    const blind = this.registry.get('colorBlindRange') === true;
    this.ghostRange.lineStyle(6, ok ? (blind ? 0x00bcd4 : 0x2e7d32) : (blind ? 0xff9800 : 0xc62828), 0.9);
    this.ghostRange.strokeCircle(this.ghostPoint.x, this.ghostPoint.y, tower.baseAttack.range);
    const left = this.ghostPoint.x + 80 > 1240;
    const x = left ? this.ghostPoint.x - 80 - CONFIRM_SIZE * 2 : this.ghostPoint.x + 80;
    const y = Phaser.Math.Clamp(this.ghostPoint.y - CONFIRM_SIZE / 2, 110, 1080);
    this.checkRoot.setPosition(x, y);
    this.cancelRoot.setPosition(x + CONFIRM_SIZE + 8, y);
    this.checkRoot.setAlpha(ok ? 1 : 0.35);
  }

  private stepShake(dt: number): void {
    for (const card of this.cards) {
      if (card.shake <= 0) {
        card.root.x = card.baseX;
        continue;
      }
      card.shake = Math.max(0, card.shake - dt);
      card.root.x = card.baseX + Math.sin(card.shake * 50) * 10;
    }
    if (this.heartShake > 0) {
      this.heartShake = Math.max(0, this.heartShake - dt);
      this.heartsRoot.x = HEARTS_BOX.x + Math.sin(this.heartShake * 60) * 8;
    } else {
      this.heartsRoot.x = HEARTS_BOX.x;
    }
  }

  private placement(): 'confirm' | 'drag' {
    const settings = this.registry.get('settings') as Settings | undefined;
    return settings?.placement ?? 'confirm';
  }

  private applyButtonSize(): void {
    const settings = this.registry.get('settings') as Settings | undefined;
    const scale = settings?.bigButtons === false ? 0.8 : 1;
    this.playRoot.setScale(scale);
    this.pauseRoot.setScale(scale);
  }

  private playSounds(): void {
    let pops = 0;
    for (const event of this.world.events) {
      if (event.type === 'enemyPopped') {
        pops += 1;
        if (pops <= 3) audioBus.play('pop');
      } else if (event.type === 'enemyLeaked') audioBus.play('leak');
      else if (event.type === 'towerPlaced') audioBus.play('place');
      else if (event.type === 'towerUpgraded') audioBus.play('upgrade');
      else if (event.type === 'victory') audioBus.play('win');
      else if (event.type === 'defeat') audioBus.play('lose');
    }
  }

  private floatPops(): void {
    for (const event of this.world.events) {
      if (event.type !== 'enemyPopped') continue;
      const label = this.add.text(event.x, event.y, `+${event.seeds}`, {
        fontFamily: 'Arial, sans-serif',
        fontSize: '36px',
        color: '#6d4c41',
      }).setOrigin(0.5).setDepth(20);
      this.tweens.add({
        targets: label,
        y: event.y - 50,
        alpha: 0,
        duration: 600,
        onComplete: () => label.destroy(),
      });
    }
  }

  private spotOk(): boolean {
    if (!this.pickedId || !this.ghostPoint) return false;
    const tower = this.world.towersById.get(this.pickedId);
    if (!tower) return false;
    if (this.world.seeds < priceOf(tower.cost, this.world)) return false;
    return canPlace(this.world, tower, this.ghostPoint.x, this.ghostPoint.y);
  }

  private priceOf(id: string): number {
    const tower = this.world.towersById.get(id);
    return tower ? priceOf(tower.cost, this.world) : 0;
  }

  private towerAt(x: number, y: number): { uid: number } | undefined {
    let best: { uid: number; d: number } | undefined;
    for (const tower of this.world.towers) {
      const def = this.world.towersById.get(tower.towerId);
      const reach = (def?.footprint ?? 28) + 20;
      const dx = x - tower.x;
      const dy = y - tower.y;
      const d = dx * dx + dy * dy;
      if (d <= reach * reach && (!best || d < best.d)) best = { uid: tower.uid, d };
    }
    return best;
  }

  private overMark(x: number, y: number): boolean {
    return this.inside(this.checkRoot, x, y) || this.inside(this.cancelRoot, x, y);
  }

  private inside(root: Phaser.GameObjects.Container, x: number, y: number): boolean {
    return x >= root.x && x <= root.x + CONFIRM_SIZE && y >= root.y && y <= root.y + CONFIRM_SIZE;
  }
}
