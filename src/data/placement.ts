import { z } from 'zod';
import placementJson from '../../data/placement.json';

/** Where the numbers for choosing a spot live: data/placement.json. */
const placementSchema = z.object({
  /** A ghost dropped on a bad spot slides to the nearest good spot within this many world units. */
  snapRadius: z.number().positive(),
  /** How finely the snap looks around (world units between candidates). */
  snapStep: z.number().positive(),
  /** Gap between the green dots that show where a friend may stand. */
  glowStep: z.number().positive(),
});

export type PlacementData = z.infer<typeof placementSchema>;

export const placementData: PlacementData = placementSchema.parse(placementJson);
