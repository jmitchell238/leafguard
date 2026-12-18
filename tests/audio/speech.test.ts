import { expect, test } from 'vitest';
import { SPEECH_PITCH, SPEECH_RATE, createSpeaker } from '../../src/audio/speech';

function fake(soundOn: boolean, withVoice = true) {
  const log: string[] = [];
  const spoken: Record<string, unknown>[] = [];
  const speaker = createSpeaker(() => ({
    soundOn,
    synth: withVoice ? { cancel: () => log.push('cancel'), speak: (u) => { log.push('speak'); spoken.push(u as Record<string, unknown>); } } : null,
    makeUtterance: withVoice ? (text) => ({ text }) : null,
  }));
  return { speaker, log, spoken };
}

test('speaks with a gentle rate and a bright pitch, cancelling the last phrase first', () => {
  const { speaker, log, spoken } = fake(true);
  speaker.speak('Throws faster!');
  expect(log).toEqual(['cancel', 'speak']);
  expect(spoken[0]).toMatchObject({ text: 'Throws faster!', rate: SPEECH_RATE, pitch: SPEECH_PITCH });
});

test('does nothing when Sounds is OFF', () => {
  const { speaker, log } = fake(false);
  speaker.speak('Hello');
  expect(log).toEqual([]);
});

test('does nothing (and does not throw) when the browser has no voice', () => {
  const { speaker } = fake(true, false);
  expect(() => speaker.speak('Hello')).not.toThrow();
  expect(() => speaker.stop()).not.toThrow();
});

test('unlock speaks one silent utterance once, even with Sounds OFF', () => {
  const { speaker, log, spoken } = fake(false);
  speaker.unlock();
  speaker.unlock();
  expect(log).toEqual(['speak']);
  expect(spoken[0]).toMatchObject({ volume: 0 });
});

test('unlock does not throw without a voice', () => {
  const { speaker } = fake(true, false);
  expect(() => speaker.unlock()).not.toThrow();
});
