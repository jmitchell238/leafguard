import Phaser from 'phaser';
import { log } from '../../platform/log';
import { friendFrame } from '../art';
import { glyphKey } from '../ui/icons';
import { slice, woodText } from '../ui/menu';
import { SAFE_CENTER, bindView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';

/**
 * Held upright, the game asks to be turned sideways. Every other scene is paused underneath
 * and picks up exactly where it was when the screen is turned back.
 */
export class RotateScene extends Phaser.Scene {
  private held: string[] = [];

  constructor() {
    super({ key: 'Rotate', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    bindView(this, { rebuild: (ctx) => this.build(ctx) });
    this.events.once('shutdown', () => this.letGo());
  }

  private build(ctx: ViewContext): void {
    if (!ctx.portrait) {
      this.letGo();
      return;
    }
    this.hold();
    const { width, height } = this.scale.gameSize;
    const cx = SAFE_CENTER.x;
    const cy = SAFE_CENTER.y;
    const dim = this.add.rectangle(cx, cy, width + 4, height + 4, 0x2f5d27, 1);
    dim.setInteractive({ useHandCursor: false });

    // The whole card is drawn around (0, 0) and blown up to nearly the screen's width.
    const card = this.add.container(cx, cy).setScale(1.3);
    card.add(slice(this, 'board', -600, -500, 1200, 1000));
    card.add(slice(this, 'parchment', -520, -430, 1040, 800));

    // A little device with a friend on its screen, turning from upright to sideways.
    const device = this.add.container(-120, -80);
    device.add(slice(this, 'board', -110, -190, 220, 380));
    device.add(slice(this, 'parchment', -84, -158, 168, 316));
    device.add(this.add.image(0, 0, friendFrame('acorn_squirrel', 'base', 'idle', 0)).setDisplaySize(150, 150));
    card.add(device);
    this.tweens.add({
      targets: device,
      angle: -90,
      duration: 900,
      hold: 700,
      repeatDelay: 300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    // The painted turn-around arrow beside it.
    const arrow = this.add.image(270, -80, glyphKey('restart')).setDisplaySize(280, 280);
    card.add(arrow);
    this.tweens.add({ targets: arrow, angle: 360, duration: 3200, repeat: -1 });
    card.add(this.add.text(0, 270, 'Turn me sideways!', woodText(84)).setOrigin(0.5));
  }

  private hold(): void {
    if (this.held.length > 0) return;
    for (const scene of this.scene.manager.getScenes(true)) {
      const key = scene.sys.settings.key;
      if (key === 'Rotate') continue;
      this.held.push(key);
      this.scene.pause(key);
      log('scene', `Rotate card pauses ${key} (screen is upright)`);
    }
  }

  private letGo(): void {
    if (this.held.length > 0) log('scene', `Rotate card resumes ${this.held.join(',')}`);
    for (const key of this.held) this.scene.resume(key);
    this.held = [];
  }
}
