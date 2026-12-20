/** Sound and music made in the browser. Nothing plays until the first tap. */
import { eventsAt, midiToFreq, stepSeconds, TRACKS, type NoteEvent, type Track, type TrackId } from './music';
import { log, logWarn } from '../platform/log';
import { playCue, type Cue } from './sfx';

export type { Cue } from './sfx';
export type { TrackId } from './music';

type AudioCtor = typeof AudioContext;

const MUSIC_LEVEL = 0.16;
const FX_LEVEL = 0.22;
const LOOKAHEAD = 0.25;
const TIMER_MS = 50;
const FADE = 0.6;
const POP_GAP = 0.04;

interface Running {
  id: TrackId;
  track: Track;
  gain: GainNode;
  step: number;
  next: number;
  timer: ReturnType<typeof setInterval>;
}

export class AudioBus {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private fxGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private voiceSource: AudioBufferSourceNode | null = null;
  private voiceToken = 0;
  private readonly voiceBuffers = new Map<string, Promise<AudioBuffer>>();
  private running: Running | null = null;
  private wanted: TrackId | null = null;
  private wantedAfter = 0;
  private lastPop = -1;
  private popCount = 0;
  musicVolume = 70;
  effectsVolume = 80;
  unlocked = false;

  /** The track the game asked for (it plays only while Music is on and the first tap has happened). */
  get track(): TrackId | null {
    return this.wanted;
  }

  /** The track that is really sounding right now, or null. */
  get playing(): TrackId | null {
    return this.running?.id ?? null;
  }

  /** For the log: whether sound is unlocked and what the audio context says. */
  debugState(): string {
    return `unlocked=${this.unlocked} ctx=${this.ctx?.state ?? 'none'}`;
  }

  /** Call from a tap. iPad Safari only allows sound after a gesture. */
  unlock(): void {
    if (this.unlocked) {
      // iPad Safari can leave the context asleep until a later tap.
      if (this.ctx && this.ctx.state === 'suspended' && !(typeof document !== 'undefined' && document.hidden)) void this.ctx.resume();
      return;
    }
    const Ctx = audioCtor();
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      void this.ctx.resume();
      this.musicGain = this.ctx.createGain();
      this.fxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.fxGain.connect(this.ctx.destination);
      this.voiceGain = this.ctx.createGain();
      this.voiceGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.unlocked = true;
      log('audio', 'unlocked', { ctx: this.ctx.state });
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.onVisibility);
      }
      this.syncMusic();
    } catch (error) {
      logWarn('audio', 'unlock failed', { error: String(error) });
      this.ctx = null;
      this.unlocked = false;
    }
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = volume;
    this.applyVolumes();
    this.syncMusic();
  }

  setEffectsVolume(volume: number): void {
    this.effectsVolume = volume;
    this.applyVolumes();
  }

  /** Ask for a track. `after` waits that many seconds before it starts (so a jingle can finish). */
  setTrack(id: TrackId, after = 0): void {
    if (this.wanted === id) return;
    this.wanted = id;
    this.wantedAfter = after;
    this.syncMusic();
  }

  play(cue: Cue): void {
    if (!this.unlocked || !this.ctx || !this.fxGain || this.effectsVolume <= 0) return;
    try {
      let variant = 0;
      if (cue === 'pop') {
        const now = this.ctx.currentTime;
        if (now - this.lastPop < POP_GAP) return;
        this.lastPop = now;
        variant = this.popCount++;
      }
      playCue(this.ctx, this.fxGain, cue, variant);
    } catch {
      // A refused sound must not stop the game.
    }
  }

  /**
   * Play a recorded voice clip (an mp3 at `url`) through the Web Audio context the first tap unlocked, which is
   * what iPad Safari allows. Stops the clip before it. Resolves true when it started, false when it could not
   * (not unlocked, Sounds off, fetch or decode failed, or a newer clip took over), so the caller can fall back.
   */
  async playVoice(url: string): Promise<boolean> {
    const token = ++this.voiceToken;
    this.stopVoice(false);
    const ctx = this.ctx;
    const gain = this.voiceGain;
    if (!this.unlocked || !ctx || !gain || this.effectsVolume <= 0) return false;
    try {
      let pending = this.voiceBuffers.get(url);
      if (!pending) {
        pending = fetch(url)
          .then((response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.arrayBuffer();
          })
          // The callback form works on every Safari; the promise form is newer.
          .then((bytes) => new Promise<AudioBuffer>((resolve, reject) => void ctx.decodeAudioData(bytes, resolve, reject)));
        this.voiceBuffers.set(url, pending);
        pending.catch(() => this.voiceBuffers.delete(url));
      }
      const buffer = await pending;
      if (token !== this.voiceToken) return false;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.onended = () => {
        if (this.voiceSource === source) this.voiceSource = null;
      };
      this.voiceSource = source;
      source.start();
      return true;
    } catch (error) {
      logWarn('audio', 'voice clip failed', { url, error: String(error) });
      return false;
    }
  }

  /** Stop the clip that is playing, if any. */
  stopVoice(cancelPending = true): void {
    if (cancelPending) this.voiceToken++;
    const source = this.voiceSource;
    this.voiceSource = null;
    try {
      source?.stop();
    } catch {
      // ignore
    }
  }

  private readonly onVisibility = (): void => {
    if (!this.ctx) return;
    try {
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    } catch {
      // ignore
    }
  };

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.fxGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setValueAtTime((Math.max(0, this.musicVolume) / 100) * MUSIC_LEVEL, now);
    this.fxGain.gain.setValueAtTime((Math.max(0, this.effectsVolume) / 100) * FX_LEVEL, now);
    this.voiceGain?.gain.setValueAtTime(Math.max(0, this.effectsVolume) / 100, now);
  }

  /** Make what is sounding match what was asked for. */
  private syncMusic(): void {
    if (!this.ctx || !this.musicGain) return;
    const want = this.musicVolume > 0 ? this.wanted : null;
    if (this.running?.id === want) return;
    if (this.running) this.retire(this.running, want === null);
    if (!want) return;
    this.startTrack(want);
  }

  /** Stop a running track: a quick fade on a switch, at once when music is turned off. */
  private retire(run: Running, immediate: boolean): void {
    clearInterval(run.timer);
    this.running = null;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    run.gain.gain.cancelScheduledValues(now);
    if (immediate) {
      run.gain.gain.setValueAtTime(0, now);
      run.gain.disconnect();
      return;
    }
    run.gain.gain.setValueAtTime(run.gain.gain.value, now);
    run.gain.gain.linearRampToValueAtTime(0, now + FADE);
    setTimeout(() => {
      try {
        run.gain.disconnect();
      } catch {
        // already gone
      }
    }, (FADE + LOOKAHEAD + 0.3) * 1000);
  }

  private startTrack(id: TrackId): void {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out) return;
    const track = TRACKS[id];
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const begin = now + (this.wantedAfter > 0 ? this.wantedAfter : 0.05);
    this.wantedAfter = 0;
    gain.gain.setValueAtTime(0, now);
    gain.gain.setValueAtTime(0, begin);
    gain.gain.linearRampToValueAtTime(1, begin + FADE);
    gain.connect(out);
    const run: Running = { id, track, gain, step: 0, next: begin, timer: 0 as unknown as Running['timer'] };
    run.timer = setInterval(() => this.pump(run), TIMER_MS);
    this.running = run;
    this.pump(run);
  }

  /** Schedule every step that starts in the next quarter second. */
  private pump(run: Running): void {
    const ctx = this.ctx;
    if (!ctx || this.running !== run) return;
    const stepLen = stepSeconds(run.track);
    while (run.next < ctx.currentTime + LOOKAHEAD) {
      const events = eventsAt(run.track, run.step);
      if (events.lead) this.note(run, events.lead, run.next, stepLen, run.track.leadWave, 0.5, 0.02);
      if (events.bass) this.note(run, events.bass, run.next, stepLen, 'sine', 0.55, 0.03);
      if (events.tick) this.note(run, { step: run.step, midi: 96, len: 1 }, run.next, stepLen, 'sine', 0.06, 0.003);
      run.step = (run.step + 1) % run.track.steps;
      run.next += stepLen;
    }
  }

  private note(run: Running, note: NoteEvent, at: number, stepLen: number, type: OscillatorType, peak: number, attack: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const dur = Math.max(0.06, note.len * stepLen * 0.92);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(midiToFreq(note.midi), at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gain);
    gain.connect(run.gain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }
}

function audioCtor(): AudioCtor | undefined {
  if (typeof AudioContext !== 'undefined') return AudioContext;
  const legacy = (globalThis as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  return legacy;
}

export const audioBus = new AudioBus();
