import type { ViewRect } from '../view/viewport';

/** Pure positions for the extras on the title screen. World units; (x, y) is the centre. */
export interface Spot {
  x: number;
  y: number;
}

export const BACKPACK_BUTTON = 160;
export const SQUIRREL_SIZE = 250;
export const SQUIRREL_HOME: Spot = { x: 620, y: 980 };
/** The backpack sits above EXIT (bottom-left), clear of PLAY, the gift, Settings and the version tag. */
export function backpackSpot(view: ViewRect): Spot {
  return { x: view.left + 140, y: view.bottom - 160 - 90 - BACKPACK_BUTTON / 2 - 20 };
}

/** The star total badge: top-left, just under the DEBUG badge. (x, y) is the badge's left edge and centre. */
export function starsBadgeSpot(view: ViewRect): Spot {
  return { x: view.left + 20, y: view.top + 135 };
}

/** The player's face button: round, right of the star badge. (x, y) is its centre. */
export const PLAYER_BUTTON = 124;
export function playerSpot(view: ViewRect): Spot {
  const badge = starsBadgeSpot(view);
  return { x: badge.x + 220 + 24 + PLAYER_BUTTON / 2, y: badge.y };
}

/** The sticker book button: right of the backpack, on the same line. */
export const BOOK_BUTTON = 160;
export function bookSpot(view: ViewRect): Spot {
  const pack = backpackSpot(view);
  return { x: pack.x + BACKPACK_BUTTON / 2 + 30 + BOOK_BUTTON / 2, y: pack.y };
}

export const PICKER_FACE = 220;

/** Centres for the picker: one big face per player, then a "+" when another player can be added. Centred in the view. */
export function pickerSlots(view: ViewRect, players: number, canAdd: boolean): Spot[] {
  const count = players + (canAdd ? 1 : 0);
  const gap = 36;
  const fit = Math.min(PICKER_FACE, (view.width * 0.9 - gap * (count - 1)) / count);
  const total = fit * count + gap * (count - 1);
  const cx = (view.left + view.right) / 2;
  const cy = (view.top + view.bottom) / 2;
  const first = cx - total / 2 + fit / 2;
  return Array.from({ length: count }, (_, n) => ({ x: first + n * (fit + gap), y: cy }));
}

/** Size of one picker face for this many slots (matches pickerSlots). */
export function pickerFaceSize(view: ViewRect, count: number): number {
  const gap = 36;
  return Math.min(PICKER_FACE, (view.width * 0.9 - gap * (count - 1)) / count);
}

export interface RowSlot extends Spot {
  size: number;
}

/** The read-only row of power-up pictures: centred in the view, shrinking only if the screen is narrow. */
export function powerupRow(view: ViewRect, count: number, size = 150, gap = 24): RowSlot[] {
  const fit = Math.min(size, (view.width * 0.9 - gap * (count - 1)) / count);
  const total = fit * count + gap * (count - 1);
  const cx = (view.left + view.right) / 2;
  const cy = (view.top + view.bottom) / 2;
  const first = cx - total / 2 + fit / 2;
  return Array.from({ length: count }, (_, n) => ({ x: first + n * (fit + gap), y: cy, size: fit }));
}

/** How many leaves and butterflies to draw for the Sparkles setting (0 = none). */
export function lifeCounts(effects: number): { leaves: number; butterflies: number } {
  if (!(effects > 0)) return { leaves: 0, butterflies: 0 };
  if (effects < 50) return { leaves: 6, butterflies: 2 };
  return { leaves: 8, butterflies: 3 };
}
