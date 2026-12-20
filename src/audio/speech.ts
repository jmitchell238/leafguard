import { log } from '../platform/log';
import { audioBus } from './audio';

/** The small part of the browser's speech voice this game uses. */
export interface SpeechSynth {
  speak(utterance: unknown): void;
  cancel(): void;
}

export interface SpeechEnv {
  synth: SpeechSynth | null;
  makeUtterance: ((text: string) => Record<string, unknown>) | null;
  soundOn: boolean;
  /** The recorded clip for a line (a URL), or null when there is none. Absent in plain browser-voice setups. */
  clipUrl?: (text: string) => string | null;
  /** Play a clip; true when it started. Stops the one before. */
  playClip?: (url: string) => Promise<boolean>;
  stopClip?: () => void;
}

export const SPEECH_RATE = 0.95;
export const SPEECH_PITCH = 1.2;

/** Build a speaker over any environment. The browser one is below; tests pass a fake. */
export function createSpeaker(env: () => SpeechEnv): { speak(text: string): void; stop(): void; unlock(): void } {
  let unlocked = false;
  let turn = 0;
  const robot = (text: string): void => {
    const { synth, makeUtterance, soundOn } = env();
    if (!soundOn || !synth || !makeUtterance) return;
    try {
      const utterance = makeUtterance(text);
      utterance.rate = SPEECH_RATE;
      utterance.pitch = SPEECH_PITCH;
      utterance.lang = 'en-US';
      synth.cancel();
      synth.speak(utterance);
    } catch {
      // A voice that fails must never stop the game.
    }
  };
  return {
    speak(text: string): void {
      const mine = ++turn;
      const { soundOn, clipUrl, playClip, stopClip } = env();
      if (!soundOn || text.trim() === '') return;
      const url = clipUrl?.(text) ?? null;
      if (!url || !playClip) {
        stopClip?.();
        robot(text);
        return;
      }
      try {
        env().synth?.cancel();
      } catch {
        // ignore
      }
      // The recorded voice first; the browser voice only when the clip is missing or fails.
      playClip(url).then(
        (ok) => {
          if (!ok && mine === turn) robot(text);
        },
        () => {
          if (mine === turn) robot(text);
        },
      );
    },
    /** Once, on a first tap: say nothing at volume 0 so iOS Safari allows later speech. Ignores the Sounds switch. */
    unlock(): void {
      if (unlocked) return;
      const { synth, makeUtterance } = env();
      if (!synth || !makeUtterance) return;
      try {
        const utterance = makeUtterance(' ');
        utterance.volume = 0;
        synth.speak(utterance);
        unlocked = true;
        log('audio', 'speech unlocked');
      } catch {
        // ignore
      }
    },
    stop(): void {
      turn++;
      try {
        env().stopClip?.();
        env().synth?.cancel();
      } catch {
        // ignore
      }
    },
  };
}

function browserEnv(): SpeechEnv {
  const w = typeof window === 'undefined' ? undefined : (window as unknown as Record<string, unknown>);
  const synth = (w?.speechSynthesis as SpeechSynth | undefined) ?? null;
  const Ctor = w?.SpeechSynthesisUtterance as (new (text: string) => Record<string, unknown>) | undefined;
  return {
    synth,
    makeUtterance: Ctor ? (text) => new Ctor(text) : null,
    // The Sounds switch: OFF means effects volume 0.
    soundOn: audioBus.effectsVolume > 0,
    clipUrl: (text) => {
      const file = manifest?.[text];
      return file ? `${import.meta.env.BASE_URL}audio/voice/${file}` : null;
    },
    playClip: (url) => audioBus.playVoice(url),
    stopClip: () => audioBus.stopVoice(),
  };
}

/** text -> mp3 file name (under audio/voice/), from public/audio/voice/manifest.json. Null until loaded or when absent. */
let manifest: Record<string, string> | null = null;

/** Fetch the voice manifest once, at boot. A missing or broken manifest just means the browser voice is used. */
export async function loadVoiceManifest(): Promise<void> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}audio/voice/manifest.json`);
    if (!response.ok) return;
    const raw: unknown = await response.json();
    if (raw && typeof raw === 'object') {
      const clean: Record<string, string> = {};
      for (const [text, file] of Object.entries(raw as Record<string, unknown>)) {
        if (typeof file === 'string') clean[text] = file;
      }
      manifest = clean;
      log('audio', 'voice manifest loaded', { lines: Object.keys(clean).length });
    }
  } catch {
    // No manifest: the browser voice speaks.
  }
}

const speaker = createSpeaker(browserEnv);

/** Say a short phrase out loud. Cuts off the one before. Silent when Sounds is OFF or the browser has no voice. */
export function speak(text: string): void {
  speaker.speak(text);
}

/** Call from the first tap. */
export function unlockSpeech(): void {
  speaker.unlock();
}

export function stopSpeaking(): void {
  speaker.stop();
}
