import Phaser from 'phaser';
import { audioBus } from '../../audio/audio';

export const SWITCH_ON = 0x43a047;
export const SWITCH_OFF = 0x9e9e9e;
const MIN_HIT = 110;
const SLIDE_MS = 120;

export interface SwitchLayout {
  /** Knob centre x, measured from the middle of the pill. */
  knobX: number;
  knobR: number;
  /** Centre of the free space beside the knob, where the word sits. */
  textX: number;
  /** Font size for the word. */
  fontSize: number;
}

/** Pure geometry of a slide switch, relative to the pill's centre. ON: knob right, word left. OFF: the reverse. */
export function slideSwitchLayout(width: number, height: number, on: boolean): SwitchLayout {
  const inset = height * 0.06;
  const knobR = height / 2 - inset;
  const edge = width / 2 - inset - knobR;
  const knobX = on ? edge : -edge;
  // Free area: from the pill's far end to the knob's near side.
  const left = on ? -width / 2 : knobX + knobR;
  const right = on ? knobX - knobR : width / 2;
  return { knobX, knobR, textX: (left + right) / 2, fontSize: Math.round(height * 0.45) };
}

export interface SlideSwitch extends Phaser.GameObjects.Container {
  /** Show a value without calling onChange. Slides the knob if the value changed. */
  set(value: boolean): void;
  /** Flip as if tapped (plays the tap sound and calls onChange). */
  toggle(): void;
}

/** One shared ON/OFF slide switch, centred on (x, y). Optional words replace ON/OFF (for example TAP/DRAG). */
export function slideSwitch(
  scene: Phaser.Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  value: boolean,
  onChange: (value: boolean) => void,
  words: { on: string; off: string } = { on: 'ON', off: 'OFF' },
): SlideSwitch {
  const pill = scene.add.graphics();
  const knob = scene.add.graphics();
  const lay = slideSwitchLayout(width, height, true);
  knob.fillStyle(0xffffff, 1);
  knob.fillCircle(0, 0, lay.knobR);
  const text = scene.add
    .text(0, 0, '', { fontFamily: 'Arial, sans-serif', fontStyle: 'bold', fontSize: `${lay.fontSize}px`, color: '#1b3a17' })
    .setOrigin(0.5, 0.5);
  const hit = scene.add.rectangle(0, 0, Math.max(width, MIN_HIT), Math.max(height, MIN_HIT), 0xffffff, 0.001);
  hit.setInteractive({ useHandCursor: false });
  const root = scene.add.container(x, y, [pill, knob, text, hit]) as SlideSwitch;
  let current = value;

  const paint = (): void => {
    const l = slideSwitchLayout(width, height, current);
    pill.clear();
    pill.fillStyle(current ? SWITCH_ON : SWITCH_OFF, 1);
    pill.fillRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    pill.lineStyle(Math.max(3, height * 0.05), current ? 0x1b5e20 : 0x616161, 1);
    pill.strokeRoundedRect(-width / 2, -height / 2, width, height, height / 2);
    text.setText(current ? words.on : words.off);
    text.setColor(current ? '#0f2e0f' : '#263238');
    text.setPosition(l.textX, 0);
  };

  const slide = (animate: boolean): void => {
    const l = slideSwitchLayout(width, height, current);
    scene.tweens.killTweensOf(knob);
    if (animate) scene.tweens.add({ targets: knob, x: l.knobX, duration: SLIDE_MS, ease: 'Sine.easeInOut' });
    else knob.x = l.knobX;
  };

  root.set = (next: boolean): void => {
    if (next === current) return;
    current = next;
    paint();
    slide(true);
  };
  root.toggle = (): void => {
    audioBus.play('tap');
    root.set(!current);
    onChange(current);
  };
  hit.on('pointerdown', () => root.toggle());
  paint();
  slide(false);
  return root;
}
