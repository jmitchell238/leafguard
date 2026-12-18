import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { audioBus } from '../../audio/audio';
import { AnimalSprite } from '../anim/AnimalSprite';
import { SQUIRREL, SQUIRREL_KEY, squirrelAtlasFiles } from '../anim/squirrelDef';
import { scaledDelta } from '../anim/animMath';
import { friendFrame } from '../art';
import { inkText, woodText } from '../ui/menu';
import { bindView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';

/** The animal whose animation is ready to try. The other friends are listed but not done yet. */
const ACTIVE_ID = 'acorn_squirrel';

const LIST = { x: 40, y: 150, w: 360, rowH: 168 };
const NAME_W = 185;
const STAGE = { x: 430, y: 150, w: 1130, h: 750 };
const FEET = { x: STAGE.x + STAGE.w / 2, y: 830 };
/** The squirrel is drawn this many times bigger than its atlas pixels. */
const SQUIRREL_SCALE = 2.4;
const BTN_H = 110;
/** How fast a thrown acorn flies, in world units per second. */
const ACORN_SPEED = 1100;
/** The special throws three acorns, this many degrees apart. */
const FAN_DEG = 14;

interface Button {
  label: Phaser.GameObjects.Text;
}

interface Shot {
  node: Phaser.GameObjects.Container;
  from: { x: number; y: number };
  to: { x: number; y: number };
  t: number;
  ms: number;
}

/** The grown-up page for trying animal animations before they go into the game. Opened from the Debug menu. */
export class AnimalsDebugScene extends Phaser.Scene {
  private selected = false;
  private slow = false;
  private target = false;
  private squirrel: AnimalSprite | null = null;
  private shots: Shot[] = [];
  private marks: { node: Phaser.GameObjects.Arc; ms: number }[] = [];

  constructor() {
    super('AnimalsDebug');
  }

  preload(): void {
    if (!this.textures.exists(SQUIRREL_KEY)) {
      const files = squirrelAtlasFiles(import.meta.env.BASE_URL);
      this.load.atlas(SQUIRREL_KEY, files.png, files.json);
    }
  }

  init(data: { selected?: boolean }): void {
    this.selected = data?.selected === true;
  }

  create(): void {
    audioBus.setTrack('menu');
    this.cameras.main.setBackgroundColor('#f3d7a4');
    this.slow = false;
    this.target = false;
    bindView(this, { rebuild: (ctx) => this.build(ctx) });
  }

  update(_time: number, delta: number): void {
    const step = scaledDelta(delta, this.slow);
    this.squirrel?.update(step);
    this.stepShots(step);
  }

  private build(ctx: ViewContext): void {
    const { view } = ctx;
    this.squirrel = null;
    this.shots = [];
    this.marks = [];
    this.add.rectangle((view.left + view.right) / 2, (view.top + view.bottom) / 2, view.width + 8, view.height + 8, 0xfff8e8);
    this.add.text(800, 70, 'ANIMALS', woodText(70)).setOrigin(0.5);
    this.buildList();
    if (this.selected) this.buildStage();
    else this.add.text(STAGE.x + STAGE.w / 2, 520, 'Tap the squirrel on the left', inkText(48)).setOrigin(0.5);
    this.button(LIST.x, 1050, LIST.w, BTN_H, 'Back', () => this.scene.start('Debug'));
  }

  private buildList(): void {
    const towers = loadGameData().towers;
    towers.forEach((tower, n) => {
      const y = LIST.y + n * LIST.rowH;
      const active = tower.id === ACTIVE_ID;
      const rowH = LIST.rowH - 14;
      const pen = this.add.graphics();
      pen.fillStyle(0xffffff, 1);
      pen.fillRoundedRect(LIST.x, y, LIST.w, rowH, 24);
      pen.lineStyle(8, active && this.selected ? 0x2e7d32 : 0xb0bec5, 1);
      pen.strokeRoundedRect(LIST.x, y, LIST.w, rowH, 24);
      const picture = this.add.image(LIST.x + 80, y + rowH / 2, friendFrame(tower.id, 'base', 'idle', 0)).setDisplaySize(130, 130);
      const name = this.add.text(LIST.x + 160, y + rowH / 2 - (active ? 0 : 20), tower.name, inkText(34, { wordWrap: { width: NAME_W } })).setOrigin(0, 0.5);
      // Shrink the name until it fits inside the card: no word wider than the space, at most two lines.
      let size = 34;
      while (size > 18 && (name.width > NAME_W + 2 || name.height > 2 * size * 1.35)) {
        size -= 2;
        name.setFontSize(size);
      }
      if (!active) {
        const soon = this.add.text(LIST.x + 160, y + rowH / 2 + 34, 'coming soon', inkText(26, { fontStyle: 'normal' })).setOrigin(0, 0.5);
        for (const item of [picture, name, soon]) item.setAlpha(0.4);
        pen.setAlpha(0.6);
        return;
      }
      const hit = this.add.rectangle(LIST.x + LIST.w / 2, y + rowH / 2, LIST.w, rowH, 0xffffff, 0.001);
      hit.setInteractive({ useHandCursor: false });
      hit.on('pointerdown', () => {
        audioBus.play('tap');
        this.scene.restart({ selected: true });
      });
    });
  }

  /** One big squirrel, a button for each of its actions, Flip, Slow and Target mode. */
  private buildStage(): void {
    const pen = this.add.graphics();
    pen.fillStyle(0xe8f5e9, 1);
    pen.fillRoundedRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h, 28);
    pen.lineStyle(6, 0x81c784, 1);
    pen.strokeRoundedRect(STAGE.x, STAGE.y, STAGE.w, STAGE.h, 28);
    pen.lineStyle(5, 0xa1887f, 1);
    pen.lineBetween(STAGE.x + 40, FEET.y, STAGE.x + STAGE.w - 40, FEET.y);

    const squirrel = new AnimalSprite(this, FEET.x, FEET.y, SQUIRREL_SCALE, SQUIRREL);
    this.squirrel = squirrel;
    squirrel.onRelease = (at, action) => this.fireAcorns(at, action);
    this.lastTap = { x: FEET.x + 420, y: FEET.y - 160 };

    // Tapping the stage in Target mode: face the tap, pick up/side/down by angle, throw an acorn at it.
    const stage = this.add.rectangle(STAGE.x + STAGE.w / 2, STAGE.y + STAGE.h / 2, STAGE.w, STAGE.h, 0xffffff, 0.001);
    stage.setInteractive({ useHandCursor: false });
    stage.setDepth(-1);
    stage.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.target) return;
      this.lastTap = { x: p.worldX, y: p.worldY };
      this.mark(p.worldX, p.worldY);
      squirrel.aimAtPoint(p.worldX, p.worldY);
    });

    const names: [string, string][] = [['Idle', 'idle'], ['Side', 'throw_side'], ['Up', 'throw_up'], ['Down', 'throw_down'], ['Special', 'special']];
    const bw = 210;
    const gap = (STAGE.w - 5 * bw) / 4;
    names.forEach(([label, action], n) => {
      this.button(STAGE.x + n * (bw + gap), 920, bw, BTN_H, label, () => squirrel.play(action));
    });
    const bw2 = (STAGE.w - 2 * 20) / 3;
    const flip = this.button(STAGE.x, 1050, bw2, BTN_H, '', () => {
      squirrel.face(squirrel.facingSide === 'right' ? 'left' : 'right');
      flip.label.setText(this.flipLabel());
    });
    flip.label.setText(this.flipLabel());
    const target = this.button(STAGE.x + bw2 + 20, 1050, bw2, BTN_H, '', () => {
      this.target = !this.target;
      target.label.setText(this.targetLabel());
    });
    target.label.setText(this.targetLabel());
    const slow = this.button(STAGE.x + 2 * (bw2 + 20), 1050, bw2, BTN_H, '', () => {
      this.slow = !this.slow;
      slow.label.setText(this.slowLabel());
    });
    slow.label.setText(this.slowLabel());
  }

  private lastTap = { x: 0, y: 0 };

  private flipLabel(): string {
    return this.squirrel?.facingSide === 'left' ? 'Facing: left' : 'Facing: right';
  }

  private targetLabel(): string {
    return this.target ? 'Target: ON' : 'Target: off';
  }

  private slowLabel(): string {
    return this.slow ? 'Slow: ON' : 'Slow: off';
  }

  /** A small red ring where the stage was tapped. */
  private mark(x: number, y: number): void {
    const ring = this.add.circle(x, y, 22).setStrokeStyle(8, 0xe53935).setFillStyle(0xe53935, 0.15);
    this.marks.push({ node: ring, ms: 900 });
  }

  /** Called on the frame the squirrel lets go: one acorn to the last tap, or three in a fan for the special. */
  private fireAcorns(from: { x: number; y: number }, action: string): void {
    const side = this.squirrel?.facingSide === 'left' ? -1 : 1;
    let to = { x: this.lastTap.x, y: this.lastTap.y };
    // Without a tap (Idle/Side/Up/Down buttons), throw along the pose's own direction.
    if (!this.target || action === 'special') {
      const deg = action === 'throw_up' ? -50 : action === 'throw_down' ? 40 : 0;
      const a = (deg * Math.PI) / 180;
      to = { x: from.x + side * Math.cos(a) * 520, y: from.y + Math.sin(a) * 520 };
    }
    if (action !== 'special') {
      this.launch(from, to);
      return;
    }
    const base = Math.atan2(to.y - from.y, to.x - from.x);
    for (const k of [-1, 0, 1]) {
      const a = base + (k * FAN_DEG * Math.PI) / 180;
      this.launch(from, { x: from.x + Math.cos(a) * 520, y: from.y + Math.sin(a) * 520 });
    }
  }

  private launch(from: { x: number; y: number }, to: { x: number; y: number }): void {
    const body = this.add.ellipse(0, 6, 30, 36, 0x8d5a2b).setStrokeStyle(3, 0x5d4037);
    const cap = this.add.ellipse(0, -10, 34, 18, 0x5d4037);
    const node = this.add.container(from.x, from.y, [body, cap]);
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    this.shots.push({ node, from, to, t: 0, ms: Math.max(150, (dist / ACORN_SPEED) * 1000) });
  }

  /** Moves the acorns and rings along; takes the Slow-scaled time step. */
  private stepShots(step: number): void {
    for (const shot of this.shots) {
      shot.t = Math.min(1, shot.t + step / shot.ms);
      shot.node.setPosition(shot.from.x + (shot.to.x - shot.from.x) * shot.t, shot.from.y + (shot.to.y - shot.from.y) * shot.t);
      shot.node.setAngle(shot.t * 540);
    }
    this.shots = this.shots.filter((s) => {
      if (s.t < 1) return true;
      s.node.destroy();
      return false;
    });
    for (const m of this.marks) m.ms -= step;
    this.marks = this.marks.filter((m) => {
      if (m.ms > 0) return true;
      m.node.destroy();
      return false;
    });
  }

  /** A big plain brown button with a label. */
  private button(x: number, y: number, w: number, h: number, label: string, onPress: () => void): Button {
    const pen = this.add.graphics();
    pen.fillStyle(0x6d4c41, 1);
    pen.fillRoundedRect(x, y, w, h, 24);
    const text = this.add.text(x + w / 2, y + h / 2, label, woodText(44)).setOrigin(0.5);
    const hit = this.add.rectangle(x + w / 2, y + h / 2, w, h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => {
      audioBus.play('tap');
      onPress();
    });
    return { label: text };
  }
}
