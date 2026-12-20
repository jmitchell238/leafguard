import { expect, test } from 'vitest';
import { stickersData } from '../../src/data/stickers';
import { dailyStickerDef } from '../../src/save/dailySticker';
import { hintFor, hintLayout } from '../../src/render/ui/stickerHint';

const byId = (id: string) => stickersData.stickers.find((def) => def.id === id)!;

test('each kind of sticker has its own picture hint and spoken line', () => {
  expect(hintFor(byId('gloop_berry'))).toEqual({ kind: 'popped', say: 'Pop one!', extra: 'none' });
  expect(hintFor(byId('boss_big_berry')).say).toBe('Beat the boss!');
  expect(hintFor(byId('map_meadow')).say).toBe('Win this map!');
  expect(hintFor(byId('map3_meadow'))).toEqual({ kind: 'threeStars', say: 'Get three stars!', extra: 'stars' });
  expect(hintFor(byId('friend_honey_bee')).say).toBe('Put this friend out!');
  expect(hintFor(byId('friend3_honey_bee'))).toEqual({ kind: 'tier3', say: 'Make it super strong!', extra: 'arrows' });
  expect(hintFor(byId('item_seed_rain')).say).toBe('Use this from your backpack!');
});

test('a daily surprise sticker says to play the daily level, not to win a map', () => {
  expect(hintFor(dailyStickerDef('2026-12-19'))).toEqual({ kind: 'daily', say: 'Play the daily level!', extra: 'none' });
});

test('every sticker in the data has a hint', () => {
  for (const def of stickersData.stickers) expect(hintFor(def).say.length).toBeGreaterThan(0);
});

const bounds = { left: 0, right: 1600, top: 0, bottom: 1200 };

test('the hint sits above the sticker, and below it when there is no room above', () => {
  const hint = hintFor(byId('gloop_berry'));
  const high = hintLayout(hint, { x: 800, y: 700, size: 200 }, bounds);
  expect(high.y).toBeLessThan(700 - 100);
  const low = hintLayout(hint, { x: 800, y: 150, size: 200 }, bounds);
  expect(low.y).toBeGreaterThan(150 + 100);
});

test('the hint stays inside the bounds and has stars or arrows when asked', () => {
  const layout = hintLayout(hintFor(byId('map3_meadow')), { x: 10, y: 1190, size: 200 }, bounds);
  expect(layout.x - layout.w / 2).toBeGreaterThanOrEqual(bounds.left);
  expect(layout.y + layout.h / 2).toBeLessThanOrEqual(bounds.bottom);
  expect(layout.parts.filter((part) => part.type === 'star')).toHaveLength(3);
  expect(hintLayout(hintFor(byId('friend3_honey_bee')), { x: 800, y: 600, size: 200 }, bounds).parts.filter((p) => p.type === 'arrow')).toHaveLength(2);
  expect(hintLayout(hintFor(byId('gloop_berry')), { x: 800, y: 600, size: 200 }, bounds).parts).toHaveLength(1);
});
