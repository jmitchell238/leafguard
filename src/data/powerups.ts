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
  /** Most of each power-up the backpack holds. */
  cap: z.number().int().min(1),
  /** How many of each a new or migrated save starts with. */
  startCount: z.number().int().min(0),
  /** Spoken when a power-up cannot be used right now. */
  notNowSay: z.string(),
  /** Looks only (render): how many pictures fly and how long the big effects last. */
  fx: z.object({
    seedIcons: z.number().int().min(1),
    heartIcons: z.number().int().min(1),
    flyMs: z.number().positive(),
    stormMs: z.number().positive(),
    stormLeaves: z.number().int().min(1),
    previewPulseHz: z.number().positive(),
    refuseGreyMs: z.number().positive(),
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
  if (data.startCount > data.cap) throw new Error(`${file}: startCount: ${data.startCount} is above cap ${data.cap}`);
  const ids = new Set<string>();
  for (const item of data.items) {
    if (ids.has(item.id)) throw new Error(`${file}: ${item.id}: duplicate id`);
    ids.add(item.id);
  }
  return data;
}

export const powerupsData: PowerupsData = validatePowerups(powerupsJson);
