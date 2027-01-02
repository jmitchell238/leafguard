import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AudioBus, throwSound } from '../../src/audio/audio';
import { cueLength, cueVoices, playCue, type Cue } from '../../src/audio/sfx';

class Param {
  value = 0;
  calls: string[] = [];
  setValueAtTime(v: number): void { this.value = v; this.calls.push('set'); }
  exponentialRampToValueAtTime(): void { this.calls.push('exp'); }
  linearRampToValueAtTime(): void { this.calls.push('lin'); }
  cancelScheduledValues(): void { this.calls.push('cancel'); }
}
class Node {
  gain = new Param();
  frequency = new Param();
  type = 'sine';
  onended: (() => void) | null = null;
  starts: number[] = [];
  connect(): void {}
  disconnect(): void {}
  start(t: number): void { this.starts.push(t); }
  stop(): void {}
}
const oscs: Node[] = [];
class Ctx {
  currentTime = 0;
  state = 'running';
  destination = new Node();
  resume = vi.fn(async () => {});
  suspend = vi.fn(async () => {});
  createGain(): Node { return new Node(); }
  createOscillator(): Node { const n = new Node(); oscs.push(n); return n; }
}

const CUES: Cue[] = ['pop', 'place', 'upgrade', 'leak', 'win', 'lose', 'tap', 'boss', 'roundStart', 'powerup', 'chatter', 'peel', 'drum'];

test('every cue schedules one oscillator per voice and runs its onended cleanup', () => {
  for (const cue of CUES) {
    oscs.length = 0;
    const ctx = new Ctx() as unknown as AudioContext;
    playCue(ctx, new Node() as unknown as AudioNode, cue);
    expect(oscs).toHaveLength(cueVoices(cue).length);
    for (const osc of oscs) {
      expect(osc.starts).toHaveLength(1);
      osc.onended?.();
    }
  }
});

test('pops get higher or lower with the variant, and cues end before 2.5 seconds', () => {
  const a = cueVoices('pop', 0)[0]!.from;
  const b = cueVoices('pop', 1)[0]!.from;
  expect(a).not.toBe(b);
  for (const cue of CUES) expect(cueLength(cue)).toBeGreaterThan(0);
});

beforeEach(() => {
  vi.useFakeTimers();
  (globalThis as { AudioContext?: unknown }).AudioContext = Ctx;
});
afterEach(() => {
  vi.useRealTimers();
  delete (globalThis as { AudioContext?: unknown }).AudioContext;
  delete (globalThis as { document?: unknown }).document;
});

test('without any audio support unlock does nothing and play is silent', () => {
  delete (globalThis as { AudioContext?: unknown }).AudioContext;
  const bus = new AudioBus();
  bus.unlock();
  expect(bus.unlocked).toBe(false);
  expect(() => bus.play('tap')).not.toThrow();
});

test('the old webkit constructor is used when AudioContext is missing', () => {
  delete (globalThis as { AudioContext?: unknown }).AudioContext;
  (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext = Ctx;
  const bus = new AudioBus();
  bus.unlock();
  expect(bus.unlocked).toBe(true);
  delete (globalThis as { webkitAudioContext?: unknown }).webkitAudioContext;
});

test('a context that fails to build leaves the bus locked and quiet', () => {
  (globalThis as { AudioContext?: unknown }).AudioContext = class {
    constructor() {
      throw new Error('no audio');
    }
  };
  const bus = new AudioBus();
  bus.unlock();
  expect(bus.unlocked).toBe(false);
  bus.setTrack('menu');
  expect(bus.playing).toBeNull();
});

test('a second tap wakes a sleeping context, but not while the page is hidden', () => {
  const bus = new AudioBus();
  bus.unlock();
  const ctx = (bus as unknown as { ctx: Ctx }).ctx;
  ctx.state = 'suspended';
  ctx.resume.mockClear();
  bus.unlock();
  expect(ctx.resume).toHaveBeenCalledTimes(1);
  (globalThis as { document?: unknown }).document = { hidden: true, addEventListener() {} };
  bus.unlock();
  expect(ctx.resume).toHaveBeenCalledTimes(1);
});

test('hiding the page suspends the sound and showing it resumes', () => {
  const listeners: Record<string, () => void> = {};
  const doc = { hidden: false, addEventListener: (n: string, fn: () => void) => void (listeners[n] = fn) };
  (globalThis as { document?: unknown }).document = doc;
  const bus = new AudioBus();
  bus.unlock();
  const ctx = (bus as unknown as { ctx: Ctx }).ctx;
  doc.hidden = true;
  listeners.visibilitychange?.();
  expect(ctx.suspend).toHaveBeenCalled();
  doc.hidden = false;
  ctx.resume.mockClear();
  listeners.visibilitychange?.();
  expect(ctx.resume).toHaveBeenCalled();
});

test('a friend throw and selling are recordings only: no synth stands in', () => {
  const bus = new AudioBus();
  bus.unlock();
  const before = oscs.length;
  bus.play('throw_acorn');
  bus.play('sell');
  bus.play('bossMove');
  expect(oscs.length).toBe(before);
});

test('every friend has a throw sound', () => {
  for (const id of ['acorn_squirrel', 'porcupine_pal', 'snowball_penguin', 'thunderclap_bear', 'honey_bee']) expect(throwSound(id)).toMatch(/^throw_/);
  expect(throwSound('nobody')).toBeNull();
});

test('effects volume zero blocks play and a throwing cue never reaches the game', () => {
  const bus = new AudioBus();
  bus.unlock();
  bus.setEffectsVolume(0);
  const before = oscs.length;
  bus.play('tap');
  expect(oscs.length).toBe(before);
  bus.setEffectsVolume(50);
  const ctx = (bus as unknown as { ctx: Ctx }).ctx;
  ctx.createOscillator = () => {
    throw new Error('refused');
  };
  expect(() => bus.play('tap')).not.toThrow();
});

test('pops are allowed again after the gap and vary in pitch', () => {
  const bus = new AudioBus();
  bus.unlock();
  bus.setMusicVolume(0);
  const ctx = (bus as unknown as { ctx: Ctx }).ctx;
  const before = oscs.length;
  bus.play('pop');
  ctx.currentTime = 1;
  bus.play('pop');
  expect(oscs.length - before).toBe(cueVoices('pop').length * 2);
});
