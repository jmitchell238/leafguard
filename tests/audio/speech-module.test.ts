import { afterEach, beforeEach, expect, test, vi } from 'vitest';

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

function voiceWindow() {
  const log: string[] = [];
  class Utterance {
    rate = 0;
    pitch = 0;
    volume = 1;
    lang = '';
    constructor(public text: string) {}
  }
  const synth = { speak: vi.fn((u: Utterance) => log.push(`speak:${u.text}`)), cancel: vi.fn(() => log.push('cancel')) };
  vi.stubGlobal('window', { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance });
  return { synth, log };
}

test('the browser speaker speaks, unlocks once and stops', async () => {
  const { synth } = voiceWindow();
  const speech = await import('../../src/audio/speech');
  speech.speak('Hello');
  expect(synth.speak).toHaveBeenCalledTimes(1);
  expect(synth.cancel).toHaveBeenCalledTimes(1);
  speech.unlockSpeech();
  speech.unlockSpeech();
  expect(synth.speak).toHaveBeenCalledTimes(2);
  speech.stopSpeaking();
  expect(synth.cancel).toHaveBeenCalledTimes(2);
});

test('with the Sounds switch OFF the browser speaker is silent', async () => {
  const { synth } = voiceWindow();
  const { audioBus } = await import('../../src/audio/audio');
  audioBus.effectsVolume = 0;
  const speech = await import('../../src/audio/speech');
  speech.speak('Hello');
  expect(synth.speak).not.toHaveBeenCalled();
});

test('a browser with no speech support does nothing and does not throw', async () => {
  vi.stubGlobal('window', {});
  const speech = await import('../../src/audio/speech');
  expect(() => {
    speech.speak('Hello');
    speech.unlockSpeech();
    speech.stopSpeaking();
  }).not.toThrow();
});

test('a voice that throws never stops the game', async () => {
  const synth = {
    speak: () => {
      throw new Error('x');
    },
    cancel: () => {
      throw new Error('x');
    },
  };
  vi.stubGlobal('window', { speechSynthesis: synth, SpeechSynthesisUtterance: class { constructor(public text: string) {} } });
  const speech = await import('../../src/audio/speech');
  expect(() => {
    speech.speak('Hello');
    speech.unlockSpeech();
    speech.stopSpeaking();
  }).not.toThrow();
});

test('empty text is never spoken', async () => {
  const { synth } = voiceWindow();
  const speech = await import('../../src/audio/speech');
  speech.speak('   ');
  expect(synth.speak).not.toHaveBeenCalled();
});
