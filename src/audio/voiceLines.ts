/**
 * Every phrase the game can speak, and the file name each one is recorded under.
 * Pure and import-free on purpose: tools/make-voice.mjs loads this file straight in Node.
 */

/** Fixed phrases spoken from the scenes. Callers import these so the list cannot drift. */
export const SAY_HI = "Hi, I'm Pip!";
export const SAY_PRESENT = 'A present!';
export const SAY_HOLD_TO_SELL = 'Hold to sell!';

/** What a locked sticker teaches, by hint kind (see render/ui/stickerHint.ts). */
export const HINT_SAY = {
  popped: 'Pop one!',
  boss: 'Beat the boss!',
  win: 'Win this map!',
  threeStars: 'Get three stars!',
  placed: 'Put this friend out!',
  tier3: 'Make it super strong!',
  used: 'Use this from your backpack!',
  daily: 'Play the daily level!',
} as const;

/** The parts of the game data that hold spoken text. The game and the tool both build this from data/*.json. */
export interface VoiceData {
  stickers: ReadonlyArray<{ name: string }>;
  /** The name of a Daily Surprise sticker (data/dailyMap.json stickerName). */
  dailyStickerName: string;
  decorations: ReadonlyArray<{ name: string }>;
  powerups: { notNowSay: string; items: ReadonlyArray<{ name: string; say: string }> };
  towers: ReadonlyArray<{ say: string; upgrades: ReadonlyArray<{ say: string }> }>;
}

/** The complete, unique list of strings speak() can receive. */
export function allVoiceLines(data: VoiceData): string[] {
  const lines: string[] = [SAY_HI, SAY_PRESENT, SAY_HOLD_TO_SELL, ...Object.values(HINT_SAY)];
  for (const sticker of data.stickers) lines.push(sticker.name);
  lines.push(data.dailyStickerName);
  for (const decor of data.decorations) lines.push(decor.name);
  lines.push(data.powerups.notNowSay);
  for (const item of data.powerups.items) lines.push(item.name, item.say);
  for (const tower of data.towers) {
    lines.push(tower.say);
    for (const upgrade of tower.upgrades) lines.push(upgrade.say);
  }
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    if (line.trim() === '' || seen.has(line)) continue;
    seen.add(line);
    out.push(line);
  }
  return out;
}

/** 32-bit FNV-1a hash as 8 hex digits. */
export function fnv1a(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** A stable file name for a line: lowercase slug plus a short hash, e.g. "pop-one-3f2a9c1b". No extension. */
export function voiceKey(text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return `${slug === '' ? 'line' : slug}-${fnv1a(text)}`;
}

/** The file for a line, relative to the site base: audio/voice/<key>.mp3. */
export function voiceFile(text: string): string {
  return `audio/voice/${voiceKey(text)}.mp3`;
}
