import type { ProjectileStyle } from './animalDefs';

/** Plain geometry for the Debug page's stand-in shots: no Phaser, so it can be tested in Node. */
export interface Point {
  x: number;
  y: number;
}

/** One shot of a volley: where it ends up and how many milliseconds after the release it leaves. */
export interface VolleyPart {
  to: Point;
  delay: number;
}

/** How far a stand-in shot flies. */
export const REACH = 520;
/** The squirrel's special throws three acorns, this many degrees apart. */
export const FAN_DEG = 14;
/** The porcupine's Quill Fountain sprays this many quills all around. */
export const FOUNTAIN_QUILLS = 14;
/** The penguin's Blizzard throws this many snowballs up, one after another. */
export const BLIZZARD_BALLS = 7;
/** The bee's Honey Hose squirts this many blobs in a long stream. */
export const HOSE_BLOBS = 10;

const rad = (deg: number): number => (deg * Math.PI) / 180;
const at = (from: Point, angle: number, dist: number): Point => ({ x: from.x + Math.cos(angle) * dist, y: from.y + Math.sin(angle) * dist });

/**
 * The shots for one release. `from` is where they leave, `to` where the normal attack is aimed, `centre` the middle of
 * the body (the fountain sprays from there). The attack is one shot; the special depends on the friend.
 */
export function volleyParts(style: ProjectileStyle, special: boolean, from: Point, to: Point, centre: Point): VolleyPart[] {
  if (!special) return [{ to, delay: 0 }];
  const base = Math.atan2(to.y - from.y, to.x - from.x);
  switch (style) {
    case 'acorn':
      return [-1, 0, 1].map((k) => ({ to: at(from, base + rad(k * FAN_DEG), REACH), delay: 0 }));
    case 'quill':
      return Array.from({ length: FOUNTAIN_QUILLS }, (_, i) => ({ to: at(centre, rad((360 / FOUNTAIN_QUILLS) * i), REACH), delay: 0 }));
    case 'shockwave':
      // Giant Clap: one huge ring that grows in place.
      return [{ to: from, delay: 0 }];
    case 'snowball':
      return Array.from({ length: BLIZZARD_BALLS }, (_, i) => ({
        to: at(from, rad(-90 + (i - (BLIZZARD_BALLS - 1) / 2) * 14), REACH + 140),
        delay: i * 70,
      }));
    case 'honey':
      return Array.from({ length: HOSE_BLOBS }, (_, i) => ({ to: at(from, base, REACH + 180), delay: i * 80 }));
  }
}
