import Phaser from 'phaser';
import { gameSave } from '../../save/device';
import type { SaveData } from '../../save/types';
import type { HudLayout } from './layout';
import { roundButton } from './menu';
import { HAND_KEY, HAND_TIP } from './icons';
import { HELP_SPOT, helpNext, type HelpEvent, type HelpStep } from './helpSteps';

const HAND_WIDTH = 240;
export const SKIP_BOX = { x: 20, y: 215, w: 120, h: 120 };

/** Remember in the save that the first-time help is over. */
export function markTutorialDone(registry: Phaser.Data.DataManager): void {
  const current = registry.get('save') as SaveData | undefined;
  if (!current || current.tutorialDone) return;
  const next: SaveData = { ...current, tutorialDone: true };
  registry.set('save', next);
  void gameSave().then((store) => store.save(next, 'tutorial'));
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
    private readonly layout: HudLayout,
  ) {
    this.step = start;
    this.ring = scene.add.graphics().setDepth(24);
    this.hand = scene.add.container(0, 0, [this.drawHand()]).setDepth(25);
    this.skip = this.drawSkip();
    this.render();
  }

  /** Where the help is now, so a rebuilt screen can pick up where it left off. */
  get current(): HelpStep {
    return this.step;
  }

  /** Throw away the pictures (the screen is being redrawn). */
  destroy(): void {
    this.tween?.stop();
    this.tween = null;
    this.ring.destroy();
    this.hand.destroy();
    this.skip.destroy();
  }

  get active(): boolean {
    return this.step !== 'done';
  }

  /** True when a point is over the skip X (so board taps ignore it). */
  overSkip(x: number, y: number): boolean {
    const box = this.layout.skip;
    return this.active && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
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
      const box = this.layout.cards[0]!;
      tipX = box.x - 8;
      tipY = box.y + box.h / 2;
    } else if (this.step === 'spot') {
      tipX = HELP_SPOT.x - 70;
      tipY = HELP_SPOT.y;
      this.ring.lineStyle(8, 0xf4c430, 0.9);
      this.ring.strokeCircle(HELP_SPOT.x, HELP_SPOT.y, 56);
    } else {
      const play = this.layout.play;
      tipX = play.x - 8;
      tipY = play.y + play.h / 2;
    }
    this.hand.setScale(this.layout.u);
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

  private drawHand(): Phaser.GameObjects.Image {
    // Painted hand pointing right. The fingertip (read from the picture's alpha) is the container origin.
    return this.scene.add
      .image(0, 0, HAND_KEY)
      .setOrigin(HAND_TIP.x, HAND_TIP.y)
      .setDisplaySize(HAND_WIDTH, HAND_WIDTH * HAND_TIP.ratio);
  }

  private drawSkip(): Phaser.GameObjects.Container {
    const box = this.layout.skip;
    const button = roundButton(
      this.scene,
      box.x + box.w / 2,
      box.y + box.h / 2,
      108 * box.s,
      'cross',
      () => {
        this.send('skip');
        this.onSkip();
      },
    );
    return button.root.setDepth(26);
  }
}
