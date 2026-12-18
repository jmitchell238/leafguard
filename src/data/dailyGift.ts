import { z } from 'zod';
import giftJson from '../../data/dailyGift.json';
import { powerupsData } from './powerups';

/** The seven days of the daily gift: data/dailyGift.json. Each day lists power-ups by id. */
const giftSchema = z.object({
  days: z
    .array(z.object({ rewards: z.array(z.object({ id: z.string(), count: z.number().int().min(1) })).min(1) }))
    .length(7),
});

export type DailyGiftData = z.infer<typeof giftSchema>;

/** Check a copy of the file. Throws an error naming the file and the id. */
export function validateDailyGift(raw: unknown, knownIds: readonly string[] = powerupsData.items.map((item) => item.id)): DailyGiftData {
  const file = 'data/dailyGift.json';
  const result = giftSchema.safeParse(raw);
  if (!result.success) throw new Error(`${file}: days: ${result.error.issues.map((issue) => issue.message).join('; ')}`);
  for (const day of result.data.days) {
    for (const reward of day.rewards) {
      if (!knownIds.includes(reward.id)) throw new Error(`${file}: ${reward.id}: not a power-up id`);
    }
  }
  return result.data;
}

export const dailyGiftData: DailyGiftData = validateDailyGift(giftJson);
