import { z } from 'zod';
import powerupsJson from '../../data/powerups.json';

/** The backpack's power-ups: data/powerups.json. Order is the order of the pictures on screen. */
const itemSchema = z.discriminatedUnion('effect', [
  z.object({ id: z.string(), name: z.string(), say: z.string(), effect: z.literal('slow'), factor: z.number().gt(0).lt(1), seconds: z.number().positive() }),
  z.object({ id: z.string(), name: z.string(), say: z.string(), effect: z.literal('maxFriend') }),
  z.object({ id: z.string(), name: z.string(), say: z.string(), effect: z.literal('seeds'), amount: z.number().int().positive() }),
  z.object({ id: z.string(), name: z.string(), say: z.string(), effect: z.literal('hearts'), amount: z.number().int().positive() }),
  z.object({ id: z.string(), name: z.string(), say: z.string(), effect: z.literal('popAll') }),
]);

const powerupsSchema = z.object({
  /** How many of each a new or migrated save starts with. */
  startCount: z.number().int().min(0),
  /** Spoken when a power-up cannot be used right now. */
  notNowSay: z.string(),
  /** Power-ups earned by playing: random ones added to the backpack. */
  earn: z.object({
    /** Per map win. */
    mapWin: z.number().int().min(0),
    /** Extra, when a win beats the best stars for that map. */
    newBest: z.number().int().min(0),
    /** Per boss gloop popped during play. */
    bossDrop: z.number().int().min(0),
  }),
  /** Looks only (render): how many pictures fly and how long the big effects last. */
  fx: z.object({
    seedIcons: z.number().int().min(1),
    heartIcons: z.number().int().min(1),
    flyMs: z.number().positive(),
    stormMs: z.number().positive(),
    stormLeaves: z.number().int().min(1),
    previewPulseHz: z.number().positive(),
    refuseGreyMs: z.number().positive(),
    /** How long an earned power-up takes to pop out and fly. */
    earnMs: z.number().positive(),
  }),
  items: z.array(itemSchema).min(1),
});

export type PowerupDef = z.infer<typeof itemSchema>;
export type PowerupsData = z.infer<typeof powerupsSchema>;

/** Check a copy of the file. Throws an error naming the file and the id. */
export function validatePowerups(raw: unknown): PowerupsData {
  const file = 'data/powerups.json';
  const result = powerupsSchema.safeParse(raw);
  if (!result.success) throw new Error(`${file}: powerups: ${result.error.issues.map((issue) => issue.message).join('; ')}`);
  const data = result.data;
  const ids = new Set<string>();
  for (const item of data.items) {
    if (ids.has(item.id)) throw new Error(`${file}: ${item.id}: duplicate id`);
    ids.add(item.id);
  }
  return data;
}

export const powerupsData: PowerupsData = validatePowerups(powerupsJson);
