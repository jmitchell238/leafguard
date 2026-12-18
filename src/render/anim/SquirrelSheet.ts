import type Phaser from 'phaser';
import sheetJson from '../../../public/assets/anim/squirrel_sheet.json';
import { frameIndexAt } from './animMath';

export const SHEET_KEY = 'squirrel_sheet';

export type SheetClip = 'idle' | 'throw';

const CLIPS: Readonly<Record<SheetClip, { frames: readonly string[]; fps: number; loop: boolean }>> = {
  idle: { frames: [0, 1, 2, 3, 2, 1].map((n) => `idle_${n % 4}`), fps: 3, loop: true },
  throw: { frames: [0, 1, 2, 3].map((n) => `throw_${n}`), fps: 6, loop: false },
};

/** The squirrel played from the sprite sheet: every frame has the same size and feet point, so it sits still while it plays. */
export class SheetSquirrel {
  readonly image: Phaser.GameObjects.Image;
  private clip: SheetClip = 'idle';
  private elapsed = 0;

  /** `x`,`y` is the squirrel's feet. */
  constructor(scene: Phaser.Scene, x: number, y: number, scale: number) {
    const origin = sheetJson.meta.origin;
    this.image = scene.add.image(x, y, SHEET_KEY, CLIPS.idle.frames[0]).setOrigin(origin.x, origin.y).setScale(scale);
  }

  get attacking(): boolean {
    return this.clip === 'throw';
  }

  play(clip: SheetClip): void {
    this.clip = clip;
    this.elapsed = 0;
    this.show();
  }

  update(deltaMs: number): void {
    this.elapsed += deltaMs;
    if (this.clip === 'throw' && frameIndexAt(this.elapsed, CLIPS.throw.frames.length, CLIPS.throw.fps, false) < 0) {
      this.play('idle');
      return;
    }
    this.show();
  }

  destroy(): void {
    this.image.destroy();
  }

  private show(): void {
    const clip = CLIPS[this.clip];
    const n = frameIndexAt(this.elapsed, clip.frames.length, clip.fps, clip.loop);
    const name = clip.frames[Math.max(0, n)];
    if (name) this.image.setFrame(name);
  }
}
