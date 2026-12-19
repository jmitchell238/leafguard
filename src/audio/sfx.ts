/** Soft synthesized sound effects. Each one is a few short oscillators that stop by themselves. */

export type Cue = 'pop' | 'place' | 'upgrade' | 'leak' | 'win' | 'lose' | 'tap' | 'boss' | 'roundStart' | 'powerup' | 'chatter' | 'peel' | 'drum';

interface Voice {
  type: OscillatorType;
  from: number;
  to?: number;
  at: number;
  dur: number;
  peak: number;
  attack?: number;
}

const PENTA = [1, 1.122, 1.26, 1.498];

/** The voices for a cue. `variant` makes repeated pops a little different. */
export function cueVoices(cue: Cue, variant = 0): Voice[] {
  const bend = PENTA[variant % PENTA.length]!;
  switch (cue) {
    case 'pop':
      return [
        { type: 'sine', from: 420 * bend, to: 170 * bend, at: 0, dur: 0.11, peak: 0.9, attack: 0.008 },
        { type: 'triangle', from: 840 * bend, to: 340 * bend, at: 0, dur: 0.05, peak: 0.35, attack: 0.004 },
      ];
    case 'place':
      return [
        { type: 'sine', from: 330, to: 150, at: 0, dur: 0.14, peak: 0.9, attack: 0.01 },
        { type: 'sine', from: 500, to: 300, at: 0.07, dur: 0.1, peak: 0.4, attack: 0.01 },
      ];
    case 'upgrade':
      return [523, 659, 784, 1047, 1319].map((freq, n) => ({
        type: 'triangle' as const, from: freq, at: n * 0.07, dur: 0.22, peak: 0.55, attack: 0.01,
      }));
    case 'leak':
      return [{ type: 'triangle', from: 210, to: 110, at: 0, dur: 0.3, peak: 0.8, attack: 0.02 }];
    case 'tap':
      return [{ type: 'sine', from: 760, to: 620, at: 0, dur: 0.06, peak: 0.5, attack: 0.004 }];
    case 'boss':
      return [
        { type: 'sine', from: 70, to: 48, at: 0, dur: 1.3, peak: 1, attack: 0.25 },
        { type: 'triangle', from: 110, to: 70, at: 0.1, dur: 1.1, peak: 0.35, attack: 0.3 },
        { type: 'sine', from: 160, to: 420, at: 0, dur: 0.9, peak: 0.12, attack: 0.4 },
      ];
    case 'roundStart':
      return [
        { type: 'sine', from: 784, at: 0, dur: 0.5, peak: 0.6, attack: 0.01 },
        { type: 'sine', from: 1175, at: 0.12, dur: 0.6, peak: 0.45, attack: 0.01 },
      ];
    case 'powerup':
      // A bright little sparkle going up, then a soft chime.
      return [784, 988, 1319, 1568].map((freq, n) => ({
        type: 'triangle' as const, from: freq, to: freq * 1.02, at: n * 0.06, dur: 0.28, peak: 0.5, attack: 0.01,
      }));
    case 'chatter':
      // A quick happy squirrel chitter: four tiny rising-and-falling chirps.
      return [0, 0.09, 0.18, 0.3].map((at, n) => ({
        type: 'triangle' as const, from: 1100 + n * 120, to: 1700 + n * 120, at, dur: 0.07, peak: 0.45, attack: 0.005,
      }));
    case 'peel':
      // A sticker coming off the page: a quick scratchy rise, then a soft pop.
      return [
        { type: 'triangle', from: 300, to: 1100, at: 0, dur: 0.12, peak: 0.3, attack: 0.005 },
        { type: 'sine', from: 700, to: 300, at: 0.13, dur: 0.09, peak: 0.6, attack: 0.005 },
      ];
    case 'drum':
      // A drum roll that speeds up and swells, then one big boom as the boss picture lands.
      return [
        ...[0, 0.14, 0.28, 0.4, 0.5, 0.58, 0.65, 0.71, 0.77, 0.82].map((at, n) => ({
          type: 'sine' as const, from: 150, to: 80, at, dur: 0.12, peak: 0.45 + n * 0.04, attack: 0.005,
        })),
        { type: 'sine', from: 95, to: 38, at: 0.88, dur: 1, peak: 1, attack: 0.01 },
        { type: 'triangle', from: 150, to: 60, at: 0.88, dur: 0.6, peak: 0.4, attack: 0.01 },
      ];
    case 'win':
      return [523, 659, 784, 1047, 784, 1047].map((freq, n) => ({
        type: 'triangle' as const, from: freq, at: n * 0.16, dur: n === 5 ? 0.9 : 0.3, peak: 0.6, attack: 0.015,
      }));
    case 'lose':
      return [392, 330, 262].map((freq, n) => ({
        type: 'sine' as const, from: freq, at: n * 0.28, dur: n === 2 ? 0.9 : 0.4, peak: 0.6, attack: 0.03,
      }));
  }
}

/** Longest a cue rings, in seconds. */
export function cueLength(cue: Cue): number {
  return Math.max(...cueVoices(cue).map((v) => v.at + v.dur));
}

export function playCue(ctx: AudioContext, out: AudioNode, cue: Cue, variant = 0): void {
  const start = ctx.currentTime;
  for (const voice of cueVoices(cue, variant)) {
    const t0 = start + voice.at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = voice.type;
    osc.frequency.setValueAtTime(voice.from, t0);
    if (voice.to) osc.frequency.exponentialRampToValueAtTime(voice.to, t0 + voice.dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(voice.peak, t0 + (voice.attack ?? 0.01));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + voice.dur);
    osc.connect(gain);
    gain.connect(out);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(t0);
    osc.stop(t0 + voice.dur + 0.02);
  }
}
