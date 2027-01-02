/**
 * Recorded sound effects. A sound picks one of its takes (never the same twice running) and bends pitch and level a
 * little. The made-up synth cue is passed in as the stand-in for a file that is missing or not read yet.
 */

export interface Clip {
  /** Paths under the game's base URL. */
  files: readonly string[];
  gain: number;
  /** How far the pitch may wander, as a part of 1. */
  bend: number;
  /** A clip with a higher priority is never dropped for a lower one. */
  priority?: number;
}

export interface SampleOptions {
  clips: Readonly<Record<string, Clip>>;
  base: string;
  random?: () => number;
  /** How many may sound at once. */
  voices?: number;
}

interface Sounding {
  source: AudioBufferSourceNode;
  priority: number;
  until: number;
}

export interface Samples {
  /** Read every file early; they are decoded once there is an audio context. */
  preload(ctx: AudioContext): void;
  /** True when a recording was started. */
  play(name: string, ctx: AudioContext, out: AudioNode): boolean;
}

export function createSamples({ clips, base, random = Math.random, voices = 12 }: SampleOptions): Samples {
  const buffers = new Map<string, AudioBuffer>();
  const loading = new Set<string>();
  const lastFile = new Map<string, string>();
  let sounding: Sounding[] = [];

  async function load(file: string, ctx: AudioContext): Promise<void> {
    if (buffers.has(file) || loading.has(file)) return;
    loading.add(file);
    try {
      const response = await fetch(base + file);
      if (!response.ok) return;
      const bytes = await response.arrayBuffer();
      // The callback form works on every Safari; the promise form is newer.
      buffers.set(file, await new Promise<AudioBuffer>((resolve, reject) => void ctx.decodeAudioData(bytes, resolve, reject)));
    } catch {
      // A missing or broken clip: the stand-in keeps playing.
    } finally {
      loading.delete(file);
    }
  }

  /** Room for one more sound of this priority? Stops the least wanted if need be. */
  function room(now: number, priority: number): boolean {
    sounding = sounding.filter((voice) => voice.until > now);
    if (sounding.length < voices) return true;
    const least = sounding.reduce((a, b) => (b.priority < a.priority ? b : a));
    if (least.priority > priority) return false;
    least.source.stop?.();
    sounding.splice(sounding.indexOf(least), 1);
    return true;
  }

  return {
    preload(ctx) {
      for (const clip of Object.values(clips)) for (const file of clip.files) void load(file, ctx);
    },
    play(name, ctx, out) {
      const clip = clips[name];
      if (!clip) return false;
      const ready = clip.files.filter((file) => buffers.has(file));
      if (!ready.length) {
        for (const file of clip.files) void load(file, ctx);
        return false;
      }
      const pool = ready.length > 1 ? ready.filter((file) => file !== lastFile.get(name)) : ready;
      const file = pool[Math.floor(random() * pool.length)]!;
      lastFile.set(name, file);
      const priority = clip.priority ?? 0;
      // A sound dropped for want of room is still "handled": the synth must not add to the crowd.
      if (!room(ctx.currentTime, priority)) return true;
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffers.get(file)!;
      source.playbackRate.value = 1 + (random() * 2 - 1) * clip.bend;
      gain.gain.value = clip.gain * (1 + (random() * 2 - 1) * 0.15);
      source.connect(gain);
      gain.connect(out);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      source.start();
      sounding.push({ source, priority, until: ctx.currentTime + (source.buffer.duration || 1) });
      return true;
    },
  };
}
