import Phaser from 'phaser';
import { bindView, overlayZoom, zoomedView } from '../view/viewport';
import type { ViewContext } from '../view/viewport';
import { audioBus } from '../../audio/audio';
import { releasePlayInput } from '../flow';
import { gameSave } from '../../save/device';
import { isOn, toggled, type AudioSwitch } from '../../save/audioSettings';
import { defaultSettings, type SaveData, type Settings } from '../../save/types';
import type { World } from '../../sim/world';

type SliderKey = 'effectsScale';
type BoolKey = 'autoStart' | 'gameHints' | 'colorBlindRange' | 'bigButtons' | 'showAimChoice';

interface Row {
  y: number;
  slider: SliderKey | null;
  bool: BoolKey | null;
  placement: boolean;
  audio: AudioSwitch | null;
  icon?: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  value: Phaser.GameObjects.Text;
  knob: Phaser.GameObjects.Graphics;
}

interface Spec {
  label: string;
  slider: SliderKey | null;
  bool: BoolKey | null;
  placement: boolean;
  audio: AudioSwitch | null;
}

const TRACK_X = 860;
const TRACK_W = 420;

/** The settings screen. Changes apply at once and are written to the device. */
export class SettingsScene extends Phaser.Scene {
  private rows: Row[] = [];
  private dragging: SliderKey | null = null;

  constructor() {
    super({ key: 'Settings', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.drag(pointer));
    this.input.on('pointerup', () => {
      this.dragging = null;
    });
    this.events.once('shutdown', () => releasePlayInput(this));
    bindView(this, {
      zoom: (ctx) => overlayZoom(ctx, 1160),
      rebuild: (ctx) => this.build(ctx),
    });
  }

  private build(ctx: ViewContext): void {
    this.rows = [];
    this.dragging = null;
    const seen = zoomedView(ctx.view, overlayZoom(ctx, 1160));
    const dim = this.add.rectangle(800, 600, seen.width + 8, seen.height + 8, 0x143018, 0.55);
    dim.setInteractive({ useHandCursor: false });
    const panel = this.add.graphics();
    panel.fillStyle(0xfff8e8, 1);
    panel.fillRoundedRect(80, 20, 1440, 1160, 36);
    panel.lineStyle(8, 0x2e7d32, 1);
    panel.strokeRoundedRect(80, 20, 1440, 1160, 36);

    const specs: Spec[] = [
      { label: 'Music', slider: null, bool: null, placement: false, audio: 'musicVolume' },
      { label: 'Sounds', slider: null, bool: null, placement: false, audio: 'effectsVolume' },
      { label: 'Sparkles', slider: 'effectsScale', bool: null, placement: false, audio: null },
      { label: 'Place', slider: null, bool: null, placement: true, audio: null },
      { label: 'Auto', slider: null, bool: 'autoStart', placement: false, audio: null },
      { label: 'Hints', slider: null, bool: 'gameHints', placement: false, audio: null },
      { label: 'Colors', slider: null, bool: 'colorBlindRange', placement: false, audio: null },
      { label: 'Big', slider: null, bool: 'bigButtons', placement: false, audio: null },
      { label: 'Grown-up: show aim choice', slider: null, bool: 'showAimChoice', placement: false, audio: null },
    ];
    specs.forEach((spec, index) => this.addRow(spec, 34 + index * 112));
    this.addBack();
    this.redraw();
  }

  private addRow(spec: Spec, y: number): void {
    const plate = this.add.graphics();
    plate.fillStyle(0xffffff, 1);
    plate.fillRoundedRect(120, y, 1360, 110, 24);
    const picture = this.add.graphics();
    if (!spec.audio) this.drawPicture(picture, spec.label, 160, y + 55);
    const label = this.add.text(230, y + 55, spec.label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '40px',
      color: '#24501a',
    }).setOrigin(0, 0.5);
    const value = this.add.text(1320, y + 55, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '36px',
      color: '#24501a',
    }).setOrigin(0.5);
    const knob = this.add.graphics();
    const hit = this.add.rectangle(800, y + 55, 1360, 110, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.press(spec, pointer));
    this.rows.push({ icon: spec.audio ? picture : undefined, y, slider: spec.slider, bool: spec.bool, placement: spec.placement, audio: spec.audio, label, value, knob });
  }

  private addBack(): void {
    const plate = this.add.graphics();
    plate.fillStyle(0xe53935, 1);
    plate.fillRoundedRect(0, 0, 160, 110, 28);
    plate.lineStyle(8, 0xffffff, 1);
    plate.beginPath();
    plate.moveTo(50, 30);
    plate.lineTo(110, 80);
    plate.moveTo(110, 30);
    plate.lineTo(50, 80);
    plate.strokePath();
    const root = this.add.container(720, 1050, plate);
    const hit = this.add.rectangle(80, 55, 160, 110, 0xffffff, 0.001);
    hit.setInteractive({ useHandCursor: false });
    root.add(hit);
    hit.on('pointerdown', () => this.scene.stop());
  }

  private press(spec: Spec, pointer: Phaser.Input.Pointer): void {
    if (spec.audio) {
      const next = toggled(this.current(), spec.audio);
      this.commit(next);
      audioBus.play('tap');
      return;
    }
    audioBus.play('tap');
    if (spec.slider) {
      this.dragging = spec.slider;
      this.drag(pointer);
      return;
    }
    const settings = this.current();
    if (spec.placement) {
      settings.placement = settings.placement === 'confirm' ? 'drag' : 'confirm';
    } else if (spec.bool) {
      settings[spec.bool] = !settings[spec.bool];
    }
    this.commit(settings);
  }

  private drag(pointer: Phaser.Input.Pointer): void {
    if (!this.dragging || !pointer.isDown) return;
    const amount = Math.round(Phaser.Math.Clamp((pointer.worldX - TRACK_X) / TRACK_W, 0, 1) * 100);
    const settings = this.current();
    settings[this.dragging] = amount;
    this.commit(settings);
  }

  private current(): Settings {
    const save = this.registry.get('save') as SaveData | undefined;
    const settings = save?.settings ?? (this.registry.get('settings') as Settings | undefined) ?? defaultSettings();
    return { ...settings };
  }

  private commit(settings: Settings): void {
    const save = this.registry.get('save') as SaveData | undefined;
    const next: SaveData = save
      ? { ...save, settings }
      : { version: 1, settings, stars: {}, best: {}, tutorialDone: false, autosave: null };
    this.registry.set('save', next);
    this.registry.set('settings', settings);
    this.registry.set('effectsScale', settings.effectsScale);
    this.registry.set('colorBlindRange', settings.colorBlindRange);
    const world = this.registry.get('world') as World | undefined;
    if (world) world.dispatch({ type: 'setAutoStart', on: settings.autoStart });
    audioBus.setMusicVolume(settings.musicVolume);
    audioBus.setEffectsVolume(settings.effectsVolume);
    void gameSave().then((store) => store.save(next));
    this.redraw();
  }

  private redraw(): void {
    const settings = (this.registry.get('settings') as Settings | undefined) ?? this.current();
    for (const row of this.rows) {
      row.knob.clear();
      if (row.audio) {
        const on = isOn(settings, row.audio);
        row.value.setText('');
        this.drawBigSwitch(row, on);
      } else if (row.slider) {
        const amount = settings[row.slider];
        row.value.setText(String(amount));
        row.knob.fillStyle(0xc8e6c9, 1);
        row.knob.fillRoundedRect(TRACK_X, row.y + 46, TRACK_W, 18, 9);
        row.knob.fillStyle(0x2e7d32, 1);
        row.knob.fillCircle(TRACK_X + (amount / 100) * TRACK_W, row.y + 55, 22);
      } else if (row.placement) {
        const on = settings.placement === 'confirm';
        row.value.setText(on ? 'Tap' : 'Drag');
        this.drawSwitch(row.knob, row.y, on);
      } else if (row.bool) {
        const on = settings[row.bool];
        row.value.setText(on ? 'On' : 'Off');
        this.drawSwitch(row.knob, row.y, on);
      }
    }
  }

  /** A big ON/OFF switch: green with ON, grey with OFF. The picture on the left changes too. */
  private drawBigSwitch(row: Row, on: boolean): void {
    const pen = row.knob;
    const x = 1080;
    const y = row.y;
    pen.fillStyle(on ? 0x43a047 : 0x9e9e9e, 1);
    pen.fillRoundedRect(x, y + 10, 340, 90, 45);
    pen.lineStyle(6, on ? 0x1b5e20 : 0x616161, 1);
    pen.strokeRoundedRect(x, y + 10, 340, 90, 45);
    pen.fillStyle(0xffffff, 1);
    pen.fillCircle(on ? x + 295 : x + 45, y + 55, 34);
    row.value.setText(on ? 'ON' : 'OFF');
    row.value.setColor('#ffffff');
    row.value.setFontStyle('bold');
    row.value.setFontSize(46);
    row.value.setPosition(on ? x + 125 : x + 215, y + 55);
    row.value.setDepth(5);
    const mark = row.audio === 'musicVolume' ? 'note' : 'speaker';
    this.drawIcon(row.icon, mark, 160, y + 55, on);
  }

  private drawIcon(pen: Phaser.GameObjects.Graphics | undefined, mark: 'note' | 'speaker', x: number, y: number, on: boolean): void {
    if (!pen) return;
    pen.clear();
    pen.fillStyle(on ? 0x2e7d32 : 0x9e9e9e, 1);
    pen.lineStyle(7, on ? 0x2e7d32 : 0x9e9e9e, 1);
    if (mark === 'note') {
      pen.fillCircle(x - 6, y + 18, 16);
      pen.fillRect(x + 4, y - 30, 8, 48);
      pen.fillRect(x + 4, y - 30, 26, 10);
    } else {
      pen.fillRect(x - 28, y - 10, 14, 20);
      pen.fillTriangle(x - 14, y - 10, x - 14, y + 10, x + 6, y + 28);
      pen.fillTriangle(x - 14, y - 10, x + 6, y - 28, x + 6, y + 28);
      if (on) {
        pen.beginPath();
        pen.arc(x + 6, y, 16, -0.9, 0.9);
        pen.strokePath();
        pen.beginPath();
        pen.arc(x + 6, y, 30, -0.9, 0.9);
        pen.strokePath();
      }
    }
    if (!on) {
      pen.lineStyle(9, 0xe53935, 1);
      pen.beginPath();
      pen.moveTo(x - 32, y - 32);
      pen.lineTo(x + 32, y + 32);
      pen.strokePath();
    }
  }

  private drawSwitch(pen: Phaser.GameObjects.Graphics, y: number, on: boolean): void {
    pen.fillStyle(on ? 0x43a047 : 0xb0bec5, 1);
    pen.fillRoundedRect(TRACK_X, y + 28, 160, 54, 27);
    pen.fillStyle(0xffffff, 1);
    pen.fillCircle(on ? TRACK_X + 128 : TRACK_X + 32, y + 55, 20);
  }

  private drawPicture(pen: Phaser.GameObjects.Graphics, label: string, x: number, y: number): void {
    pen.fillStyle(0x2e7d32, 1);
    if (label === 'Music') {
      pen.fillCircle(x, y, 16);
      pen.fillRect(x + 10, y - 28, 8, 36);
    } else if (label === 'Sounds') {
      pen.fillTriangle(x - 16, y - 12, x - 16, y + 12, x + 8, y);
    } else if (label === 'Sparkles') {
      pen.fillCircle(x, y, 8);
      pen.fillCircle(x - 18, y + 10, 5);
      pen.fillCircle(x + 16, y - 12, 5);
    } else if (label === 'Place') {
      pen.fillCircle(x, y + 8, 16);
    } else if (label === 'Auto') {
      pen.fillTriangle(x - 12, y - 16, x - 12, y + 16, x + 16, y);
    } else if (label === 'Colors') {
      pen.fillStyle(0x00bcd4, 1);
      pen.fillCircle(x - 10, y, 12);
      pen.fillStyle(0xff9800, 1);
      pen.fillCircle(x + 12, y, 12);
    } else {
      pen.fillRoundedRect(x - 16, y - 16, 32, 32, 8);
    }
  }
}
