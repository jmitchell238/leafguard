import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { audioBus } from '../../audio/audio';
import { scaledDelta } from '../anim/animMath';
import { RIG_PART_FILES, SquirrelRig, partKey } from '../anim/SquirrelRig';
import { SHEET_KEY, SheetSquirrel } from '../anim/SquirrelSheet';
import { friendFrame } from '../art';
import { inkText, woodText } from '../ui/menu';
import { bindView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';

/** The animal whose animation is ready to try. The other friends are listed but not done yet. */
const ACTIVE_ID = 'acorn_squirrel';

const LIST = { x: 40, y: 150, w: 340, rowH: 168 };
const PANEL_W = 560;
const PANELS = [{ x: 420, title: 'Sprite sheet' }, { x: 1020, title: 'Cut-up (parts)' }] as const;
const FEET_Y = 800;
const RIG_SCALE = 0.62;
/** The sheet squirrel is drawn smaller in its cells, so it is scaled up to stand as tall as the cut-up one. */
const SHEET_SCALE = 1.39;

interface Button {
  label: Phaser.GameObjects.Text;
}

/** The grown-up page for trying animal animations before they go into the game. Opened from the Debug menu. */
export class AnimalsDebugScene extends Phaser.Scene {
  private selected = false;
  private slow = false;
  private sheet: SheetSquirrel | null = null;
  private rig: SquirrelRig | null = null;

  constructor() {
    super('AnimalsDebug');
  }

  preload(): void {
    const base = import.meta.env.BASE_URL;
    if (!this.textures.exists(SHEET_KEY)) {
      this.load.atlas(SHEET_KEY, `${base}assets/anim/squirrel_sheet.png`, `${base}assets/anim/squirrel_sheet.json`);
    }
    for (const file of RIG_PART_FILES) {
      if (!this.textures.exists(partKey(file))) this.load.image(partKey(file), `${base}assets/anim/squirrel_parts/${file}.png`);
    }
  }

  init(data: { selected?: boolean }): void {
    this.selected = data?.selected === true;
  }

  create(): void {
    audioBus.setTrack('menu');
    this.cameras.main.setBackgroundColor('#f3d7a4');
    this.slow = false;
    bindView(this, { rebuild: (ctx) => this.build(ctx) });
  }

  update(_time: number, delta: number): void {
    const step = scaledDelta(delta, this.slow);
    this.sheet?.update(step);
    this.rig?.update(step);
  }

  private build(ctx: ViewContext): void {
    const { view } = ctx;
    this.sheet = null;
    this.rig = null;
    this.add.rectangle((view.left + view.right) / 2, (view.top + view.bottom) / 2, view.width + 8, view.height + 8, 0xfff8e8);
    this.add.text(800, 70, 'ANIMALS', woodText(70)).setOrigin(0.5);
    this.buildList();
    if (this.selected) this.buildStage();
    else this.add.text(1000, 520, 'Tap the squirrel on the left', inkText(48)).setOrigin(0.5);

    const slowButton = this.button(640, 1040, 320, 120, '', () => {
      this.slow = !this.slow;
      slowButton.label.setText(this.slowLabel());
    });
    slowButton.label.setText(this.slowLabel());
    this.button(LIST.x, 1040, LIST.w, 120, 'Back', () => this.scene.start('Debug'));
  }

  private slowLabel(): string {
    return this.slow ? 'Slow: ON' : 'Slow: off';
  }

  private buildList(): void {
    const towers = loadGameData().towers;
    towers.forEach((tower, n) => {
      const y = LIST.y + n * LIST.rowH;
      const active = tower.id === ACTIVE_ID;
      const pen = this.add.graphics();
      pen.fillStyle(0xffffff, 1);
      pen.fillRoundedRect(LIST.x, y, LIST.w, LIST.rowH - 14, 24);
      pen.lineStyle(8, active && this.selected ? 0x2e7d32 : 0xb0bec5, 1);
      pen.strokeRoundedRect(LIST.x, y, LIST.w, LIST.rowH - 14, 24);
      const rowH = LIST.rowH - 14;
      const picture = this.add.image(LIST.x + 80, y + rowH / 2, friendFrame(tower.id, 'base', 'idle', 0)).setDisplaySize(130, 130);
      const name = this.add.text(LIST.x + 160, y + rowH / 2 - (active ? 0 : 22), tower.name, inkText(34, { wordWrap: { width: 170 } })).setOrigin(0, 0.5);
      if (!active) {
        const soon = this.add.text(LIST.x + 160, y + rowH / 2 + 34, 'coming soon', inkText(28, { fontStyle: 'normal' })).setOrigin(0, 0.5);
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

  /** Both versions of the squirrel, side by side, each with its own Idle and Attack buttons. */
  private buildStage(): void {
    PANELS.forEach((panel, n) => {
      const pen = this.add.graphics();
      pen.fillStyle(0xe8f5e9, 1);
      pen.fillRoundedRect(panel.x, 150, PANEL_W, 760, 28);
      pen.lineStyle(6, 0x81c784, 1);
      pen.strokeRoundedRect(panel.x, 150, PANEL_W, 760, 28);
      this.add.text(panel.x + PANEL_W / 2, 195, panel.title, inkText(46)).setOrigin(0.5);
      pen.lineStyle(5, 0xa1887f, 1);
      pen.lineBetween(panel.x + 40, FEET_Y, panel.x + PANEL_W - 40, FEET_Y);
      if (n === 0) {
        this.sheet = new SheetSquirrel(this, panel.x + 250, FEET_Y, SHEET_SCALE);
      } else {
        this.rig = new SquirrelRig(this, panel.x + 215, FEET_Y, RIG_SCALE);
      }
      this.button(panel.x + 10, 930, 260, 110, 'Idle', () => (n === 0 ? this.sheet?.play('idle') : this.rig?.idle()));
      this.button(panel.x + 290, 930, 260, 110, 'Attack', () => (n === 0 ? this.sheet?.play('throw') : this.rig?.attack()));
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
