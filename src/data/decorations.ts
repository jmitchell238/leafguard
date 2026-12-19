import { z } from 'zod';
import decorationsJson from '../../data/decorations.json';

/** Treehouse decorations: data/decorations.json. Order is the order on the shelf. */
export const DECOR_ICONS = ['swing', 'lights', 'flag', 'slide', 'house', 'flower', 'lantern', 'chime', 'bird', 'hammock', 'scope', 'pumpkin'] as const;
export type DecorIcon = (typeof DECOR_ICONS)[number];

/** How a decoration moves when it is tapped on the title. */
export const DECOR_WIGGLES = ['swing', 'twinkle', 'chirp', 'sway', 'hop'] as const;
export type DecorWiggle = (typeof DECOR_WIGGLES)[number];

export const DECOR_CUES = ['tap', 'peel', 'powerup', 'chatter', 'drum', 'place'] as const;

const spot = z.object({ x: z.number(), y: z.number() });

const decorSchema = z.object({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/),
  /** Spoken when the picture is tapped. */
  name: z.string().min(1),
  /** Stars it costs from the star wallet. */
  price: z.number().int().min(1),
  /** The painted picture: 'decor/<id>.png' (public/assets/decor, transparent, about 256 px). */
  art: z.string().regex(/^decor\/[a-z0-9_]+\.png$/),
  /** True once the painted picture is in public/assets/decor. Until then a drawn stand-in is shown. */
  ready: z.boolean(),
  /** Where it appears when bought, in title world units (the 4:3 title, tree at its middle). */
  defaultSpot: spot,
  /** Size on the title: 1 is 256 world units wide. */
  scale: z.number().positive(),
  /** 'back' draws behind the squirrel, 'front' in front of it. Both are in front of the painted tree. */
  layer: z.enum(['back', 'front']),
  /** Picks the stand-in drawing. */
  icon: z.enum(DECOR_ICONS),
  /** Main color of the stand-in, '#rrggbb'. */
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  wiggle: z.enum(DECOR_WIGGLES),
  cue: z.enum(DECOR_CUES),
});

const decorationsSchema = z.object({
  /** The allowed area for a decoration's centre, in title world units. */
  area: z.object({ left: z.number(), right: z.number(), top: z.number(), bottom: z.number() }),
  decorations: z.array(decorSchema).min(1),
});

export type DecorDef = z.infer<typeof decorSchema>;
export type DecorArea = z.infer<typeof decorationsSchema>['area'];
export type DecorationsData = z.infer<typeof decorationsSchema>;

export function validateDecorations(raw: unknown): DecorationsData {
  const data = decorationsSchema.parse(raw);
  const ids = new Set<string>();
  for (const def of data.decorations) {
    if (ids.has(def.id)) throw new Error(`Duplicate decoration id: ${def.id}`);
    ids.add(def.id);
    if (def.art !== `decor/${def.id}.png`) throw new Error(`Decoration ${def.id}: art must be decor/${def.id}.png`);
    const { left, right, top, bottom } = data.area;
    if (def.defaultSpot.x < left || def.defaultSpot.x > right || def.defaultSpot.y < top || def.defaultSpot.y > bottom) {
      throw new Error(`Decoration ${def.id}: default spot is outside the allowed area`);
    }
  }
  if (data.area.left >= data.area.right || data.area.top >= data.area.bottom) throw new Error('Decoration area is empty');
  return data;
}

export const decorationsData: DecorationsData = validateDecorations(decorationsJson);
