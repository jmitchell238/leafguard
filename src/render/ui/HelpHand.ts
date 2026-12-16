import Phaser from 'phaser';
import { gameSave } from '../../save/device';
import type { SaveData } from '../../save/types';
import { PLAY_BOX, shopCardBox } from './layout';
import { HELP_SPOT, helpNext, type HelpEvent, type HelpStep } from './helpSteps';

export const SKIP_BOX = { x: 20, y: 215, w: 120, h: 120 };

/** Remember in the save that the first-time help is over. */
export function markTutorialDone(registry: Phaser.Data.DataManager): void {
  const current = registry.get('save') as SaveData | undefined;
  if (!current || current.tutorialDone) return;
  const next: SaveData = { ...current, tutorialDone: true };
  registry.set('save', next);
  void gameSave().then((store) => store.save(next));
}

/** A friendly bouncing hand and a big X to skip it. Picture only. */
export class HelpHand {
  private step: HelpStep;
  private readonly hand: Phaser.GameObjects.Container;
  private readonly ring: Phaser.GameObjects.Graphics;
  private readonly skip: Phaser.GameObjects.Container;
  private tween: Phaser.Tweens.Tween | null = null;
  private shownStep: HelpStep | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    start: HelpStep,
    private readonly onSkip: () => void,
  ) {
    this.step = start;
    this.ring = scene.add.graphics().setDepth(24);
    this.hand = scene.add.container(0, 0, [this.drawHand()]).setDepth(25);
    this.skip = this.drawSkip();
    this.render();
  }

  get active(): boolean {
    return this.step !== 'done';
  }

  /** True when a point is over the skip X (so board taps ignore it). */
  overSkip(x: number, y: number): boolean {
    return (
      this.active &&
      x >= SKIP_BOX.x && x <= SKIP_BOX.x + SKIP_BOX.w &&
      y >= SKIP_BOX.y && y <= SKIP_BOX.y + SKIP_BOX.h
    );
  }

  send(event: HelpEvent): void {
    const next = helpNext(this.step, event);
    if (next === this.step) return;
    this.step = next;
    this.render();
  }

  private render(): void {
    if (this.shownStep === this.step) return;
    this.shownStep = this.step;
    this.tween?.stop();
    this.tween = null;
    this.ring.clear();
    const show = this.step !== 'done';
    this.hand.setVisible(show);
    this.skip.setVisible(show);
    if (!show) return;
    // The fingertip is the container origin; the hand points right.
    let tipX: number;
    let tipY: number;
    if (this.step === 'card') {
      const box = shopCardBox(0);
      tipX = box.x - 8;
      tipY = box.y + box.h / 2;
    } else if (this.step === 'spot') {
      tipX = HELP_SPOT.x - 70;
      tipY = HELP_SPOT.y;
      this.ring.lineStyle(8, 0xf4c430, 0.9);
      this.ring.strokeCircle(HELP_SPOT.x, HELP_SPOT.y, 56);
    } else {
      tipX = PLAY_BOX.x - 8;
      tipY = PLAY_BOX.y + PLAY_BOX.h / 2;
    }
    this.hand.setPosition(tipX - 24, tipY);
    this.tween = this.scene.tweens.add({
      targets: this.hand,
      x: tipX,
      duration: 450,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private drawHand(): Phaser.GameObjects.Graphics {
    const pen = this.scene.add.graphics();
    // Cuff and palm, then a rounded pointing finger. Tip at (0, 0), pointing right.
    pen.fillStyle(0xffd9b0, 1);
    pen.lineStyle(6, 0x8d5a2b, 1);
    pen.fillRoundedRect(-200, -34, 140, 68, 22);
    pen.strokeRoundedRect(-200, -34, 140, 68, 22);
    pen.fillRoundedRect(-80, -22, 80, 44, 22);
    pen.strokeRoundedRect(-80, -22, 80, 44, 22);
    pen.fillStyle(0xffd9b0, 1);
    pen.fillRoundedRect(-150, 20, 60, 30, 14);
    pen.fillStyle(0x43a047, 1);
    pen.fillRoundedRect(-230, -40, 36, 80, 10);
    return pen;
  }

  private drawSkip(): Phaser.GameObjects.Container {
    const plate = this.scene.add.graphics();
    plate.fillStyle(0xfff8e8, 1);
    plate.fillRoundedRect(4, 4, SKIP_BOX.w - 8, SKIP_BOX.h - 8, 26);
    plate.lineStyle(6, 0x2e7d32, 1);
    plate.strokeRoundedRect(4, 4, SKIP_BOX.w - 8, SKIP_BOX.h - 8, 26);
    plate.lineStyle(14, 0xe53935, 1);
    plate.beginPath();
    plate.moveTo(34, 34);
    plate.lineTo(SKIP_BOX.w - 34, SKIP_BOX.h - 34);
    plate.moveTo(SKIP_BOX.w - 34, 34);
    plate.lineTo(34, SKIP_BOX.h - 34);
    plate.strokePath();
    const hit = this.scene.add.rectangle(SKIP_BOX.w / 2, SKIP_BOX.h / 2, SKIP_BOX.w, SKIP_BOX.h, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', () => {
      this.send('skip');
      this.onSkip();
    });
    return this.scene.add.container(SKIP_BOX.x, SKIP_BOX.y, [plate, hit]).setDepth(26);
  }
}
