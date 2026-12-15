/** Soft tones made in the browser. Nothing plays until the first tap. */

export type Cue = 'pop' | 'place' | 'upgrade' | 'leak' | 'win' | 'lose';

type AudioCtor = typeof AudioContext;

const TONE: Record<Cue, readonly number[]> = {
  pop: [660],
  place: [440],
  upgrade: [520, 780],
  leak: [220],
  win: [523, 659, 784],
  lose: [392, 262],
};

export class AudioBus {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private fxGain: GainNode | null = null;
  musicVolume = 70;
  effectsVolume = 80;
  unlocked = false;

  /** Call from a tap. iPad Safari only allows sound after a gesture. */
  unlock(): void {
    if (this.unlocked) return;
    const Ctx = audioCtor();
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      void this.ctx.resume();
      this.musicGain = this.ctx.createGain();
      this.fxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.fxGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.startMusic();
      this.unlocked = true;
    } catch {
      this.ctx = null;
      this.unlocked = false;
    }
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = volume;
    this.applyVolumes();
  }

  setEffectsVolume(volume: number): void {
    this.effectsVolume = volume;
    this.applyVolumes();
  }

  play(cue: Cue): void {
    if (!this.unlocked || !this.ctx || !this.fxGain || this.effectsVolume <= 0) return;
    try {
      const notes = TONE[cue];
      notes.forEach((freq, index) => this.blip(freq, index * 0.12));
    } catch {
      // A refused sound must not stop the game.
    }
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.fxGain) return;
    const now = this.ctx.currentTime;
    // Effects stay quieter than the music at the default 80 vs 70.
    this.musicGain.gain.setValueAtTime(this.musicVolume / 100 * 0.08, now);
    this.fxGain.gain.setValueAtTime(this.effectsVolume / 100 * 0.05, now);
  }

  private startMusic(): void {
    if (!this.ctx || !this.musicGain) return;
    for (const freq of [220, 330]) {
      const tone = this.ctx.createOscillator();
      tone.type = 'sine';
      tone.frequency.value = freq;
      tone.connect(this.musicGain);
      tone.start();
    }
  }

  private blip(freq: number, delay: number): void {
    if (!this.ctx || !this.fxGain) return;
    const now = this.ctx.currentTime + delay;
    const tone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    tone.type = 'sine';
    tone.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(1, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    tone.connect(gain);
    gain.connect(this.fxGain);
    tone.start(now);
    tone.stop(now + 0.18);
  }
}

function audioCtor(): AudioCtor | undefined {
  if (typeof AudioContext !== 'undefined') return AudioContext;
  const legacy = (globalThis as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  return legacy;
}

export const audioBus = new AudioBus();
