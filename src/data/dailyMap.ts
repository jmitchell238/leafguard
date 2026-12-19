import { z } from 'zod';
import dailyJson from '../../data/dailyMap.json';

/** Everything the Daily Surprise generator reads: data/dailyMap.json. Numbers live here, not in the generator. */
const range = z.tuple([z.number(), z.number()]);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

const dailySchema = z.object({
  themes: z
    .array(
      z.object({
        theme: z.enum(['meadow', 'autumn', 'pond', 'snow', 'twilight', 'beach', 'mushroom', 'orchard', 'canyon', 'cloud']),
        /** The theme's main gloop (a badge picture). */
        gloop: z.string(),
        /** Colors for the little map picture and the sticker badge. */
        ground: hex,
        road: hex,
        edge: hex,
        badge: hex,
      }),
    )
    .min(1),
  /** Which existing maps' round bands a day may use, and how often. The map also gives the seeds and the boss. */
  bands: z.array(z.object({ map: z.string(), weight: z.number().positive() })).min(1),
  motifs: z.array(z.enum(['sun', 'moon', 'flower'])).min(1),
  name: z.string(),
  stickerName: z.string(),
  layout: z.object({
    twoRoadChance: z.number().min(0).max(1),
    verticalChance: z.number().min(0).max(1),
    /** Lane counts to pick from (a number listed twice is twice as likely). */
    laneCounts: z.array(z.number().int().min(2)).min(1),
    alongStart: range,
    alongEnd: range,
    verticalAlongStart: range,
    verticalAlongEnd: range,
    acrossStart: z.number(),
    acrossEnd: z.number(),
    verticalAcrossStart: z.number(),
    verticalAcrossEnd: z.number(),
    maxWiggle: z.number(),
    turnBulge: z.number(),
    forkEndX: range,
    forkEndY: range,
    forkStartA: range,
    forkStartB: range,
    forkWiggle: z.number(),
    offBoard: z.number(),
  }),
  checks: z.object({
    /** Centerlines of two stretches of road that are not neighbours stay at least this far apart. */
    minRoadGap: z.number(),
    /** Stretches closer than this along the road count as neighbours. */
    minLoopArc: z.number(),
    /** Two roads may come together over this much of their last stretch. */
    mergeZone: z.number(),
    boardInset: z.number(),
    minSpots: z.number().int(),
    bigSpotShare: z.number(),
    spotGrid: z.number(),
    attempts: z.number().int().min(1),
  }),
  blockers: z.object({
    groves: range,
    rocks: range,
    pondChance: z.number(),
    roadClearance: z.number(),
    houseClearance: z.number(),
    tries: z.number().int(),
    /** A day with less scenery than this is made again from a new layout. */
    minBlockers: z.number().int(),
    grove: z.object({ w: range, h: z.number() }),
    rock: z.object({ w: range, h: z.number() }),
    pond: z.object({ w: range, h: range }),
  }),
});

export type DailyMapConfig = z.infer<typeof dailySchema>;

export function validateDailyMapConfig(raw: unknown): DailyMapConfig {
  const result = dailySchema.safeParse(raw);
  if (!result.success) throw new Error(`data/dailyMap.json: ${result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
  return result.data;
}

export const dailyMapConfig: DailyMapConfig = validateDailyMapConfig(dailyJson);
