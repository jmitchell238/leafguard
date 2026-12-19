import { z } from 'zod';
import stickersJson from '../../data/stickers.json';

/** The sticker book: data/stickers.json. Order is the order on the page. */
export const STICKER_PAGES = ['gloops', 'bosses', 'maps', 'friends', 'items', 'special'] as const;
export type StickerPage = (typeof STICKER_PAGES)[number];

const ruleSchema = z.discriminatedUnion('kind', [
  /** A gloop popped for the first time. */
  z.object({ kind: z.literal('popped'), enemy: z.string() }),
  /** A boss beaten. */
  z.object({ kind: z.literal('boss'), enemy: z.string() }),
  /** A map won. */
  z.object({ kind: z.literal('win'), map: z.string() }),
  /** A map won with 3 stars (gold ring). */
  z.object({ kind: z.literal('threeStars'), map: z.string() }),
  /** A friend placed. */
  z.object({ kind: z.literal('placed'), tower: z.string() }),
  /** A friend with any tier-3 upgrade (gold ring). */
  z.object({ kind: z.literal('tier3'), tower: z.string() }),
  /** A power-up used. */
  z.object({ kind: z.literal('used'), powerup: z.string() }),
]);

const stickerSchema = z.object({
  id: z.string().min(1),
  page: z.enum(STICKER_PAGES),
  /** An existing texture key (gloop, boss, map card, friend or power-up picture). */
  art: z.string().min(1),
  /** Spoken when the sticker is tapped. */
  name: z.string().min(1),
  rule: ruleSchema,
});

const stickersSchema = z.object({
  pages: z.array(z.enum(STICKER_PAGES)),
  stickers: z.array(stickerSchema).min(1),
});

export type StickerRule = z.infer<typeof ruleSchema>;
export type StickerDef = z.infer<typeof stickerSchema>;
export type StickersData = z.infer<typeof stickersSchema>;

export function validateStickers(raw: unknown): StickersData {
  const data = stickersSchema.parse(raw);
  const ids = new Set<string>();
  for (const sticker of data.stickers) {
    if (ids.has(sticker.id)) throw new Error(`Duplicate sticker id: ${sticker.id}`);
    ids.add(sticker.id);
  }
  return data;
}

export const stickersData: StickersData = validateStickers(stickersJson);
