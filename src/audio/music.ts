/** Music as plain data: three short loops. Nothing here touches the browser. */

export type TrackId = 'menu' | 'play' | 'boss';

export interface NoteEvent {
  /** Step the note starts on (one step is an eighth note). */
  step: number;
  /** MIDI note number. */
  midi: number;
  /** Length in steps. */
  len: number;
}

export interface Track {
  id: TrackId;
  bpm: number;
  /** Steps in the loop. One bar is 8 steps. */
  steps: number;
  lead: NoteEvent[];
  bass: NoteEvent[];
  /** Steps that get a soft tick (empty means none). */
  ticks: number[];
  leadWave: OscillatorType;
}

const SEMITONE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C5" is a note, "C#5:2" lasts two steps, "-" or "-:2" is a rest. Returns the notes and how many steps were used. */
export function parseNotes(text: string): { notes: NoteEvent[]; steps: number } {
  const notes: NoteEvent[] = [];
  let step = 0;
  for (const token of text.trim().split(/\s+/)) {
    if (!token) continue;
    const [name = '', lenText] = token.split(':');
    const len = lenText ? Number(lenText) : 1;
    if (name !== '-') {
      const match = /^([A-G])([#b]?)(\d)$/.exec(name);
      if (!match) throw new Error(`music: bad note ${token}`);
      const shift = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
      notes.push({ step, midi: 12 * (Number(match[3]) + 1) + SEMITONE[match[1]!]! + shift, len });
    }
    step += len;
  }
  return { notes, steps: step };
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** A bass line: the bar's root on beat 1 and its fifth on beat 3. */
function bassFrom(roots: readonly number[]): NoteEvent[] {
  const out: NoteEvent[] = [];
  roots.forEach((root, bar) => {
    out.push({ step: bar * 8, midi: root, len: 3 });
    out.push({ step: bar * 8 + 4, midi: root + 7, len: 3 });
  });
  return out;
}

function make(
  id: TrackId,
  bpm: number,
  melody: string,
  roots: readonly number[],
  leadWave: OscillatorType,
  tickEvery: number,
): Track {
  const parsed = parseNotes(melody);
  const ticks: number[] = [];
  if (tickEvery > 0) for (let s = 0; s < parsed.steps; s += tickEvery) ticks.push(s);
  return { id, bpm, steps: parsed.steps, lead: parsed.notes, bass: bassFrom(roots), ticks, leadWave };
}

// MIDI roots for the bass: C3=48, F3=53, G2=43, A2=45, D3=50, E2=40, F2=41.
const MENU = make(
  'menu',
  84,
  `E5:2 G5:2 E5:2 C5:2   F5:2 A5:2 F5:2 C5:2   E5:2 A5:2 C6:2 A5:2   B5:2 G5:2 D5:2 -:2
   E5:2 G5:2 C6:4        A5:2 F5:2 C5:4        D5:2 G5:2 B5:2 D6:2   C6:4 G5:2 -:2`,
  [48, 53, 45, 43, 48, 53, 43, 48],
  'sine',
  0,
);

const PLAY = make(
  'play',
  120,
  `G5 B5 D6 B5 G5 B5 D6 -   E5 G5 C6 G5 E5 G5 C6 -   F#5 A5 D6 A5 F#5 A5 D6 -   B5:2 G5:2 D5:2 G5:2
   D6 B5 G5 B5 D6 B5 G5 -   E5 G5 B5 G5 E5 G5 B5 -   C6 B5 A5 G5 E5:2 G5:2     A5:2 F#5:2 D5:2 -:2`,
  [43, 48, 50, 43, 43, 40, 48, 50],
  'triangle',
  2,
);

const BOSS = make(
  'boss',
  132,
  `A5 - C6 - E6:2 C6 A5   A5 - C6 - B5:2 G5:2   A5 - C6 - F6:2 E6 C6   B5 - E6 - G#5:2 E6 B5
   E6 D6 C6 B5 A5:2 C6:2   C6 A5 F5 A5 C6:2 A5:2   D6 - F6 - A6:2 F6 D6   E6:2 D6 B5 G#5:2 B5:2`,
  [45, 45, 41, 40, 45, 41, 50, 40],
  'triangle',
  1,
);

export const TRACKS: Record<TrackId, Track> = { menu: MENU, play: PLAY, boss: BOSS };

export function stepSeconds(track: Track): number {
  return 60 / track.bpm / 2;
}

export interface StepEvents {
  lead: NoteEvent | null;
  bass: NoteEvent | null;
  tick: boolean;
}

/** What starts on one step of the loop. */
export function eventsAt(track: Track, step: number): StepEvents {
  return {
    lead: track.lead.find((note) => note.step === step) ?? null,
    bass: track.bass.find((note) => note.step === step) ?? null,
    tick: track.ticks.includes(step),
  };
}
