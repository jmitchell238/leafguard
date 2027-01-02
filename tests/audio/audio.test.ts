import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioBus } from '../../src/audio/audio';
import { cueLength, cueVoices, type Cue } from '../../src/audio/sfx';
import { isOn, toggled } from '../../src/save/audioSettings';
import { defaultSave, defaultSettings } from '../../src/save/types';
import { fitSaveToLevels } from '../../src/save/migrate';
import { loadGameData } from '../../src/data/load';

class FakeParam {
  value = 0;
  setValueAtTime(v: number): void { this.value = v; }
  exponentialRampToValueAtTime(): void {}
  linearRampToValueAtTime(): void {}
  cancelScheduledValues(): void {}
}
class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  type = 'sine';
  onended: (() => void) | null = null;
  connections = 0;
  connect(): void { this.connections += 1; }
  disconnect(): void { this.connections = 0; }
  start(): void { fake.started += 1; }
  stop(): void {}
}
const fake = { started: 0, ctx: null as FakeCtx | null };
class FakeCtx {
  currentTime = 0;
  destination = new FakeNode();
  constructor() { fake.ctx = this; }
  resume = vi.fn(async () => {});
  suspend = vi.fn(async () => {});
  createGain(): FakeNode { return new FakeNode(); }
  createOscillator(): FakeNode { return new FakeNode(); }
}

describe('sound cues', () => {
  it('every cue has soft, short voices', () => {
    const cues: Cue[] = ['pop', 'place', 'upgrade', 'leak', 'win', 'lose', 'tap', 'boss', 'roundStart', 'powerup', 'chatter', 'peel', 'drum'];
    for (const cue of cues) {
      expect(cueVoices(cue).length).toBeGreaterThan(0);
      expect(cueLength(cue)).toBeLessThan(2.5);
      for (const v of cueVoices(cue)) expect(v.peak).toBeLessThanOrEqual(1);
    }
  });
});

describe('on/off switches', () => {
  it('toggle between the default level and 0', () => {
    const base = defaultSettings();
    expect(isOn(base, 'musicVolume')).toBe(true);
    const off = toggled(base, 'musicVolume');
    expect(off.musicVolume).toBe(0);
    expect(isOn(off, 'musicVolume')).toBe(false);
    expect(toggled(off, 'musicVolume').musicVolume).toBe(70);
    expect(toggled(off, 'effectsVolume').effectsVolume).toBe(0);
    expect(toggled(defaultSettings(), 'effectsVolume').effectsVolume).toBe(0);
  });
  it('old saves with slider values still load', () => {
    const save = defaultSave();
    save.settings.musicVolume = 33;
    save.settings.effectsVolume = 0;
    const fitted = fitSaveToLevels(save, loadGameData());
    expect(fitted.settings.musicVolume).toBe(33);
    expect(isOn(fitted.settings, 'musicVolume')).toBe(true);
    expect(isOn(fitted.settings, 'effectsVolume')).toBe(false);
  });
});

describe('AudioBus with a fake AudioContext', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fake.started = 0;
    (globalThis as { AudioContext?: unknown }).AudioContext = FakeCtx;
  });
  afterEach(() => {
    vi.useRealTimers();
    delete (globalThis as { AudioContext?: unknown }).AudioContext;
  });

  it('remembers the place the game asked music for', () => {
    const bus = new AudioBus();
    bus.setTrack('menu');
    bus.unlock();
    expect(bus.track).toBe('menu');
    bus.setTrack('boss');
    expect(bus.jukebox.status().place).toBe('boss');
    expect(bus.playing).toBeNull();
  });

  it('Sounds OFF silences every effect; ON plays them', () => {
    const bus = new AudioBus();
    bus.unlock();
    bus.setTrack('menu');
    bus.setMusicVolume(0);
    bus.setEffectsVolume(0);
    const before = fake.started;
    for (const cue of ['pop', 'tap', 'win'] as const) bus.play(cue);
    expect(fake.started).toBe(before);
    bus.setEffectsVolume(80);
    bus.play('tap');
    expect(fake.started).toBeGreaterThan(before);
  });

  it('rate limits pops that land in the same instant', () => {
    const bus = new AudioBus();
    bus.unlock();
    bus.setMusicVolume(0);
    const before = fake.started;
    bus.play('pop');
    const one = fake.started - before;
    bus.play('pop');
    expect(fake.started - before).toBe(one);
  });
});
