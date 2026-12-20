// @ts-nocheck
// Node's file and process types are not installed; this test reads source files.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { allVoiceLines, HINT_SAY, SAY_HI, SAY_HOLD_TO_SELL, SAY_PRESENT, voiceFile, voiceKey, type VoiceData } from '../../src/audio/voiceLines';
import { dailyMapConfig } from '../../src/data/dailyMap';
import { decorationsData } from '../../src/data/decorations';
import { loadGameData } from '../../src/data/load';
import { powerupsData } from '../../src/data/powerups';
import { stickersData } from '../../src/data/stickers';
import { dailyStickerDef } from '../../src/save/dailySticker';
import { hintFor } from '../../src/render/ui/stickerHint';

const game = loadGameData();
const data: VoiceData = {
  stickers: stickersData.stickers,
  dailyStickerName: dailyMapConfig.stickerName,
  decorations: decorationsData.decorations,
  powerups: powerupsData,
  towers: game.towers,
};
const lines = allVoiceLines(data);
const set = new Set(lines);

test('the line list is not empty and has no repeats or blanks', () => {
  expect(lines.length).toBeGreaterThan(50);
  expect(set.size).toBe(lines.length);
  expect(lines.every((line) => line.trim() === line && line !== '')).toBe(true);
});

test('every spoken text the builders produce is in the list', () => {
  for (const sticker of stickersData.stickers) {
    expect(set.has(sticker.name)).toBe(true);
    expect(set.has(hintFor(sticker).say)).toBe(true);
  }
  expect(set.has(dailyStickerDef('2026-01-01').name)).toBe(true);
  expect(set.has(hintFor(dailyStickerDef('2026-01-01')).say)).toBe(true);
  for (const say of Object.values(HINT_SAY)) expect(set.has(say)).toBe(true);
  for (const decor of decorationsData.decorations) expect(set.has(decor.name)).toBe(true);
  expect(set.has(powerupsData.notNowSay)).toBe(true);
  for (const item of powerupsData.items) {
    expect(set.has(item.name)).toBe(true);
    expect(set.has(item.say)).toBe(true);
  }
  for (const tower of game.towers) {
    expect(set.has(tower.say)).toBe(true);
    for (const upgrade of tower.upgrades) expect(set.has(upgrade.say)).toBe(true);
  }
  for (const say of [SAY_HI, SAY_PRESENT, SAY_HOLD_TO_SELL]) expect(set.has(say)).toBe(true);
});

/** Every speak(...) call in src, by file, with what its argument must be. A new call must be added here. */
const CALL_SITES: Record<string, string[]> = {
  'render/scenes/BookScene.ts': ['def.name', 'hint.say'],
  'render/scenes/HudScene.ts': ['powerupsData.notNowSay', 'item.say'],
  'render/scenes/TitleScene.ts': ['SAY_HI'],
  'render/ui/GiftBox.ts': ['SAY_PRESENT'],
  'render/ui/TitleBackpack.ts': ['item.name'],
  'render/ui/TitleDecor.ts': ['def.name'],
  'render/ui/UpgradePanel.ts': ['def.say', 'say', 'next.say', 'SAY_HOLD_TO_SELL'],
};

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : path.endsWith('.ts') ? [path] : [];
  });
}

test('each speak() call site is one the list covers', () => {
  const found: Record<string, string[]> = {};
  const src = join(process.cwd(), 'src');
  for (const file of sourceFiles(src)) {
    const rel = file.slice(src.length + 1).replaceAll('\\', '/');
    if (rel === 'audio/speech.ts' || rel === 'audio/voiceLines.ts') continue;
    const text = readFileSync(file, 'utf-8');
    const args = [...text.matchAll(/(?<![\w.])speak\(([^()]*)\)/g)].map((match) => match[1]!.trim());
    if (args.length > 0) found[rel] = args;
  }
  expect(Object.keys(found).sort()).toEqual(Object.keys(CALL_SITES).sort());
  for (const [file, args] of Object.entries(found)) {
    // The argument sets match (a call may repeat), and no call passes a bare string that is not in the list.
    expect([...new Set(args)].sort()).toEqual([...CALL_SITES[file]!].sort());
    for (const arg of args) expect(/^['"]/.test(arg)).toBe(false);
  }
});

test('voiceKey is stable, filename-safe and distinct per line', () => {
  expect(voiceKey('Pop one!')).toBe(voiceKey('Pop one!'));
  expect(voiceKey('Pop one!')).toMatch(/^pop-one-[0-9a-f]{8}$/);
  expect(voiceFile('Hi!')).toMatch(/^audio\/voice\/hi-[0-9a-f]{8}\.mp3$/);
  expect(voiceKey('!!!')).toMatch(/^line-[0-9a-f]{8}$/);
  const keys = new Set(lines.map(voiceKey));
  expect(keys.size).toBe(lines.length);
  expect(voiceKey('Pop one!')).not.toBe(voiceKey('Pop one'));
});
