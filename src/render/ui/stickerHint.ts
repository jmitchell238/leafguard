import type { StickerDef } from '../../data/stickers';
import { isDailyStickerId } from '../../save/dailySticker';

/** What a locked sticker teaches. Pictures first (the child cannot read); the line is spoken. */
export type HintKind = 'popped' | 'boss' | 'win' | 'threeStars' | 'placed' | 'tier3' | 'used' | 'daily';

export interface StickerHint {
  kind: HintKind;
  /** The short line to speak. */
  say: string;
  /** Extra pictures drawn beside the sticker's own art: three stars, or arrows pointing up. */
  extra: 'none' | 'stars' | 'arrows';
}

const SAY: Record<HintKind, string> = {
  popped: 'Pop one!',
  boss: 'Beat the boss!',
  win: 'Win this map!',
  threeStars: 'Get three stars!',
  placed: 'Put this friend out!',
  tier3: 'Make it super strong!',
  used: 'Use this from your backpack!',
  daily: 'Play the daily level!',
};

export const HINT_MS = 2000;

/** The hint for a sticker that is not earned yet. Daily surprise stickers are checked first: their rule is a plain win. */
export function hintFor(def: StickerDef): StickerHint {
  const kind: HintKind = isDailyStickerId(def.id) ? 'daily' : def.rule.kind;
  return { kind, say: SAY[kind], extra: kind === 'threeStars' ? 'stars' : kind === 'tier3' ? 'arrows' : 'none' };
}

export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface HintPart {
  type: 'art' | 'star' | 'arrow';
  /** Relative to the bubble centre. */
  x: number;
  y: number;
  size: number;
}

export interface HintLayout {
  /** Bubble centre and size, in the same space as the sticker. */
  x: number;
  y: number;
  w: number;
  h: number;
  parts: HintPart[];
}

/**
 * Where the hint bubble goes: above the sticker (below it when there is no room above), kept inside `bounds`.
 * The sticker's own picture is first, then the stars or arrows beside it.
 */
export function hintLayout(hint: StickerHint, sticker: { x: number; y: number; size: number }, bounds: Rect): HintLayout {
  const art = sticker.size * 0.7;
  const small = art * 0.45;
  const count = hint.extra === 'none' ? 0 : hint.extra === 'stars' ? 3 : 2;
  const pad = art * 0.25;
  const w = pad * 2 + art + (count > 0 ? pad + count * small + (count - 1) * pad * 0.3 : 0);
  const h = art + pad * 2;
  const gap = sticker.size * 0.1;
  const above = sticker.y - sticker.size / 2 - gap - h / 2;
  const below = sticker.y + sticker.size / 2 + gap + h / 2;
  let y = above - h / 2 >= bounds.top ? above : below;
  y = Math.min(Math.max(y, bounds.top + h / 2), bounds.bottom - h / 2);
  const x = Math.min(Math.max(sticker.x, bounds.left + w / 2), bounds.right - w / 2);
  const parts: HintPart[] = [{ type: 'art', x: -w / 2 + pad + art / 2, y: 0, size: art }];
  for (let n = 0; n < count; n++) {
    parts.push({
      type: hint.extra === 'stars' ? 'star' : 'arrow',
      x: -w / 2 + pad * 2 + art + small / 2 + n * (small + pad * 0.3),
      y: 0,
      size: small,
    });
  }
  return { x, y, w, h, parts };
}
