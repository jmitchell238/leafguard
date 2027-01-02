/** Sound and music. Songs and recorded effects, with the synth cues as the stand-in. Nothing plays until the first tap. */
import sfxTable from '../../data/sfx.json';
import { createJukebox, type Jukebox, type LevelSetter } from './jukebox';
import { log, logWarn } from '../platform/log';
import { createSamples, type Samples } from './samples';
import { playCue, type Cue } from './sfx';
import { PLACES, songFiles, type TrackId } from './songs';

export type { Cue } from './sfx';
export type { TrackId } from './songs';

/** Sounds that only exist as recordings: the friends' throws, selling and a boss's tricks. */
export type RecordedCue = 'sell' | 'bossMove' | 'throw_acorn' | 'throw_quill' | 'throw_snowball' | 'throw_clap' | 'throw_honey';
export type SoundId = Cue | RecordedCue;

const THROWS: Readonly<Record<string, RecordedCue>> = {
  acorn_squirrel: 'throw_acorn',
  porcupine_pal: 'throw_quill',
  snowball_penguin: 'throw_snowball',
  thunderclap_bear: 'throw_clap',
  honey_bee: 'throw_honey',
};

/** The sound of a friend's attack. */
export function throwSound(towerId: string): RecordedCue | null {
  return THROWS[towerId] ?? null;
}

type AudioCtor = typeof AudioContext;

const FX_LEVEL = 0.22;
/** The saved Music level that means "as made": the songs are quiet files played at full volume. */
const MUSIC_FULL = 70;
/** The saved Sounds level at which the recorded effects play as made. */
const SAMPLE_FULL = 80;
/** Music under a speaking voice. */
const DUCK = 0.3;
/** The least seconds between two of the same sound. */
const GAPS: Partial<Record<SoundId, number>> = {
  pop: 0.04,
  tap: 0.03,
  sell: 0.1,
  bossMove: 0.8,
  throw_acorn: 0.14,
  throw_quill: 0.18,
  throw_snowball: 0.25,
  throw_clap: 0.3,
  throw_honey: 0.16,
};
const RECORDED_ONLY: ReadonlySet<SoundId> = new Set<SoundId>(['sell', 'bossMove', 'throw_acorn', 'throw_quill', 'throw_snowball', 'throw_clap', 'throw_honey']);

const base = (): string => import.meta.env?.BASE_URL ?? '/';

export class AudioBus {
  private ctx: AudioContext | null = null;
  private fxGain: GainNode | null = null;
  private sampleGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;
  private voiceSource: AudioBufferSourceNode | null = null;
  private voiceToken = 0;
  private readonly voiceBuffers = new Map<string, Promise<AudioBuffer>>();
  private wanted: TrackId | null = null;
  private readonly lastPlayed = new Map<SoundId, number>();
  private readonly samples: Samples = createSamples({ clips: sfxTable, base: base() });
  /** The music player; it follows the Music switch and the page being hidden. */
  readonly jukebox: Jukebox = createJukebox({
    game: 'leafguard',
    files: songFiles(base()),
    places: PLACES,
    enabled: () => this.musicVolume > 0,
    attach: (element) => this.attach(element),
  });
  musicVolume = 70;
  effectsVolume = 80;
  unlocked = false;

  /** The place the game asked music for. */
  get track(): TrackId | null {
    return this.wanted;
  }

  /** The song that is on right now, or null (off, not tapped yet, or in the quiet between songs). */
  get playing(): string | null {
    return this.jukebox.status().current;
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
      this.fxGain = this.ctx.createGain();
      this.fxGain.connect(this.ctx.destination);
      this.sampleGain = this.ctx.createGain();
      this.sampleGain.connect(this.ctx.destination);
      this.voiceGain = this.ctx.createGain();
      this.voiceGain.connect(this.ctx.destination);
      this.applyVolumes();
      this.unlocked = true;
      log('audio', 'unlocked', { ctx: this.ctx.state });
      this.samples.preload(this.ctx);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', this.onVisibility);
        if (typeof window !== 'undefined') this.jukebox.listen();
      }
    } catch (error) {
      logWarn('audio', 'unlock failed', { error: String(error) });
      this.ctx = null;
      this.unlocked = false;
    }
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = volume;
    this.applyMusicLevel();
    this.jukebox.refresh();
  }

  setEffectsVolume(volume: number): void {
    this.effectsVolume = volume;
    this.applyVolumes();
  }

  /** Ask for a place's music. `after` waits that many seconds before it starts (so a jingle can finish). */
  setTrack(id: TrackId, after = 0): void {
    if (this.wanted === id) return;
    this.wanted = id;
    this.jukebox.setPlace(id, after);
  }

  play(cue: SoundId): void {
    const ctx = this.ctx;
    if (!this.unlocked || !ctx || !this.fxGain || !this.sampleGain || this.effectsVolume <= 0) return;
    try {
      const gap = GAPS[cue];
      if (gap) {
        const now = ctx.currentTime;
        const last = this.lastPlayed.get(cue);
        if (last !== undefined && now - last < gap) return;
        this.lastPlayed.set(cue, now);
      }
      if (this.samples.play(cue, ctx, this.sampleGain) || RECORDED_ONLY.has(cue)) return;
      playCue(ctx, this.fxGain, cue as Cue);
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
        if (this.voiceSource !== source) return;
        this.voiceSource = null;
        this.applyMusicLevel();
      };
      this.voiceSource = source;
      source.start();
      this.applyMusicLevel();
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
    this.applyMusicLevel();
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
    if (!this.ctx || !this.fxGain || !this.sampleGain) return;
    const now = this.ctx.currentTime;
    const effects = Math.max(0, this.effectsVolume);
    this.fxGain.gain.setValueAtTime((effects / 100) * FX_LEVEL, now);
    this.sampleGain.gain.setValueAtTime(effects / SAMPLE_FULL, now);
    this.voiceGain?.gain.setValueAtTime(effects / 100, now);
  }

  private applyMusicLevel(): void {
    const level = Math.max(0, Math.min(1, this.musicVolume / MUSIC_FULL));
    this.jukebox.setLevel(level * (this.voiceSource ? DUCK : 1));
  }

  /** Put a music player through Web Audio, so its level can be set on an iPhone too. */
  private attach(element: HTMLAudioElement): LevelSetter | null {
    const ctx = this.ctx;
    if (!ctx?.createMediaElementSource) return null;
    try {
      const gain = ctx.createGain();
      ctx.createMediaElementSource(element).connect(gain);
      gain.connect(ctx.destination);
      return (level) => void (gain.gain.value = level);
    } catch (error) {
      logWarn('audio', 'music stays outside Web Audio', { error: String(error) });
      return null;
    }
  }
}

function audioCtor(): AudioCtor | undefined {
  if (typeof AudioContext !== 'undefined') return AudioContext;
  const legacy = (globalThis as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
  return legacy;
}

export const audioBus = new AudioBus();
