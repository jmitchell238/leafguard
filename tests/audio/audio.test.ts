import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioBus } from '../../src/audio/audio';
import { TRACKS, eventsAt, midiToFreq, parseNotes } from '../../src/audio/music';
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

describe('music data', () => {
  it('has three tracks whose bass, lead and loop length line up', () => {
    for (const id of ['menu', 'play', 'boss'] as const) {
      const track = TRACKS[id];
      expect(track.steps).toBe(64);
      expect(track.lead.length).toBeGreaterThan(10);
      expect(track.bass.length).toBe(16);
      for (const note of [...track.lead, ...track.bass]) {
        expect(note.step + note.len).toBeLessThanOrEqual(track.steps + 3);
        expect(note.midi).toBeGreaterThan(30);
        expect(note.midi).toBeLessThan(100);
      }
    }
    expect(TRACKS.boss.bpm).toBeGreaterThan(TRACKS.play.bpm);
    expect(TRACKS.play.bpm).toBeGreaterThan(TRACKS.menu.bpm);
  });
  it('parses notes and rests', () => {
    expect(parseNotes('C5 - A4:2')).toEqual({
      notes: [{ step: 0, midi: 72, len: 1 }, { step: 2, midi: 69, len: 2 }],
      steps: 4,
    });
    expect(() => parseNotes('H9')).toThrow();
    expect(midiToFreq(69)).toBeCloseTo(440);
  });
  it('finds what starts on a step', () => {
    expect(eventsAt(TRACKS.menu, 0).lead?.midi).toBe(76);
    expect(eventsAt(TRACKS.menu, 0).bass?.midi).toBe(48);
    expect(eventsAt(TRACKS.menu, 1).lead).toBeNull();
  });
});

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

  it('plays nothing before the first tap, then starts the asked-for track', () => {
    const bus = new AudioBus();
    bus.setTrack('menu');
    expect(bus.track).toBe('menu');
    expect(bus.playing).toBeNull();
    bus.unlock();
    expect(bus.playing).toBe('menu');
    expect(fake.started).toBeGreaterThan(0);
  });

  it('switches track and keeps scheduling while the clock moves', () => {
    const bus = new AudioBus();
    bus.unlock();
    bus.setTrack('menu');
    bus.setTrack('play');
    expect(bus.playing).toBe('play');
    const before = fake.started;
    fake.ctx!.currentTime = 2;
    vi.advanceTimersByTime(100);
    expect(fake.started).toBeGreaterThan(before);
    bus.setTrack('boss');
    expect(bus.playing).toBe('boss');
  });

  it('Music OFF stops the music at once and ON brings it back', () => {
    const bus = new AudioBus();
    bus.unlock();
    bus.setTrack('play');
    bus.setMusicVolume(0);
    expect(bus.playing).toBeNull();
    const before = fake.started;
    fake.ctx!.currentTime = 5;
    vi.advanceTimersByTime(500);
    expect(fake.started).toBe(before);
    bus.setMusicVolume(70);
    expect(bus.playing).toBe('play');
  });

  it('Music OFF at boot (before the tap) is respected', () => {
    const bus = new AudioBus();
    bus.setMusicVolume(0);
    bus.setTrack('menu');
    bus.unlock();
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
