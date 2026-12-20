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

function clipSpeaker(play: (url: string) => Promise<boolean>) {
  const log: string[] = [];
  const speaker = createSpeaker(() => ({
    soundOn: true,
    synth: { cancel: () => log.push('cancel'), speak: (u) => log.push(`robot:${(u as { text: string }).text}`) },
    makeUtterance: (text) => ({ text }),
    clipUrl: (text) => (text === 'Hi!' ? '/leafguard/audio/voice/hi.mp3' : null),
    playClip: (url) => {
      log.push(`clip:${url}`);
      return play(url);
    },
    stopClip: () => log.push('stopClip'),
  }));
  return { speaker, log };
}

test('a line with a recorded clip plays the clip and not the robot voice', async () => {
  const { speaker, log } = clipSpeaker(async () => true);
  speaker.speak('Hi!');
  await Promise.resolve();
  await Promise.resolve();
  expect(log).toEqual(['cancel', 'clip:/leafguard/audio/voice/hi.mp3']);
});

test('a line with no clip, or a clip that fails, falls back to the robot voice', async () => {
  const a = clipSpeaker(async () => false);
  a.speaker.speak('Hi!');
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(a.log).toContain('robot:Hi!');
  const b = clipSpeaker(async () => true);
  b.speaker.speak('Other');
  expect(b.log).toContain('robot:Other');
  const c = clipSpeaker(() => Promise.reject(new Error('x')));
  c.speaker.speak('Hi!');
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(c.log).toContain('robot:Hi!');
});

test('a newer line cancels the old clip\'s fallback', async () => {
  let release: (ok: boolean) => void = () => undefined;
  const { speaker, log } = clipSpeaker(() => new Promise((resolve) => (release = resolve)));
  speaker.speak('Hi!');
  speaker.speak('Other');
  release(false);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(log.filter((entry) => entry === 'robot:Hi!')).toEqual([]);
});
