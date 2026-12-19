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
}

export const SPEECH_RATE = 0.95;
export const SPEECH_PITCH = 1.2;

/** Build a speaker over any environment. The browser one is below; tests pass a fake. */
export function createSpeaker(env: () => SpeechEnv): { speak(text: string): void; stop(): void; unlock(): void } {
  let unlocked = false;
  return {
    speak(text: string): void {
      const { synth, makeUtterance, soundOn } = env();
      if (!soundOn || !synth || !makeUtterance || text.trim() === '') return;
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
      try {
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
  };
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
