import type { ViewRect } from '../view/viewport';
import { SAFE_HEIGHT } from '../view/viewport';

/** Boxes from GAME_SPEC.md section 4.3, in world units. */
export interface HudBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const SEEDS_BOX: HudBox = { x: 20, y: 15, w: 290, h: 80 };
export const HEARTS_BOX: HudBox = { x: 330, y: 15, w: 290, h: 80 };
export const ROUND_BOX: HudBox = { x: 1366, y: 10, w: 124, h: 90 };
export const PAUSE_BOX: HudBox = { x: 1490, y: 0, w: 110, h: 110 };
export const PLAY_BOX: HudBox = { x: 1380, y: 995, w: 200, h: 190 };
export const CONFIRM_SIZE = 110;
export const BACK_BOX: HudBox = { x: 1365, y: 125, w: 116, h: 110 };
/** Sits right of Back on the same row: pick the selected friend up and put it somewhere else. */
export const MOVE_BOX: HudBox = { x: 1485, y: 125, w: 110, h: 110 };
export const PANEL_HEADER: HudBox = { x: 1365, y: 240, w: 230, h: 110 };
export const TARGET_BOX: HudBox = { x: 1365, y: 355, w: 230, h: 110 };
const SKIP_DESIGN = { x: 20, y: 215, w: 120, h: 120 };
export const SELL_BOX: HudBox = { x: 1365, y: 845, w: 230, h: 110 };

export function upgradeBox(index: number): HudBox {
  return { x: 1365, y: 470 + 125 * index, w: 230, h: 120 };
}

export function shopCardBox(index: number): HudBox {
  return { x: 1378, y: 118 + 172 * index, w: 212, h: 164 };
}

/** Buttons a player can tap. Counters are not buttons. */
export function interactiveBoxes(): HudBox[] {
  return [
    PAUSE_BOX,
    PLAY_BOX,
    shopCardBox(0),
    shopCardBox(1),
    shopCardBox(2),
    shopCardBox(3),
    shopCardBox(4),
    { x: 0, y: 0, w: CONFIRM_SIZE, h: CONFIRM_SIZE },
    BACK_BOX,
    MOVE_BOX,
    TARGET_BOX,
    SELL_BOX,
    upgradeBox(0),
    upgradeBox(1),
    upgradeBox(2),
  ];
}

/** A HUD box on screen, in world units. `s` is how much bigger than the 4:3 design it is drawn. */
export interface HudSlot extends HudBox {
  s: number;
}

/** Where every HUD piece sits for this screen. On a 4:3 screen it is exactly the boxes above. */
export interface HudLayout {
  /** UI scale asked for by the screen (1 unless the screen is small). */
  u: number;
  /** Scale actually used (u, held back when the strip would not fit). */
  s: number;
  columns: 1 | 2;
  /** The wooden strip on the right edge. */
  frame: HudBox;
  /** Left edge of the strip's tappable parts. The board needs nothing past this. */
  stripLeft: number;
  round: HudSlot;
  pause: HudSlot;
  play: HudSlot;
  back: HudSlot;
  move: HudSlot;
  header: HudSlot;
  target: HudSlot;
  sell: HudSlot;
  cards: HudSlot[];
  upgrades: HudSlot[];
  /** The counters and hint hang from the top-left corner: origin and scale of that group. */
  left: { x: number; y: number; s: number };
  /** The help hand's skip X. */
  skip: HudSlot;
  /** The backpack button, bottom-left of the screen. */
  backpack: HudSlot;
  /** The five power-up buttons, in a row that opens to the right of the backpack. */
  powerups: HudSlot[];
}

/** Power-up buttons in the open row, in design units. At least 110 wide, with a gap. */
export const POWERUP_SIZE = 120;
export const POWERUP_GAP = 12;
export const BACKPACK_SIZE = 110;
export const BACKPACK_MARGIN = 16;
export const POWERUP_COUNT = 5;

/** The backpack button and the row it opens, pinned to the bottom-left corner. `u` is the screen's UI scale. */
export function backpackSlots(view: ViewRect, u = 1): { backpack: HudSlot; powerups: HudSlot[] } {
  const size = BACKPACK_SIZE * u;
  const backpack: HudSlot = { x: view.left + BACKPACK_MARGIN * u, y: view.bottom - size - BACKPACK_MARGIN * u, w: size, h: size, s: u };
  const step = (POWERUP_SIZE + POWERUP_GAP) * u;
  const first = backpack.x + size + POWERUP_GAP * u;
  const rowSize = POWERUP_SIZE * u;
  const powerups = Array.from({ length: POWERUP_COUNT }, (_, n): HudSlot => ({
    x: first + n * step,
    y: view.bottom - rowSize - BACKPACK_MARGIN * u,
    w: rowSize,
    h: rowSize,
    s: u,
  }));
  return { backpack, powerups };
}

/** The board's own tap area: the sim's play area. Taps outside it cannot place a friend. */
export const BOARD_TAP = { right: 1360, top: 100 } as const;

const DESIGN_STRIP_X = 1360;
const COL_W = 230;
const COL_GAP = 8;
const STRIP_PAD = 12;
const CARD_ROW = 172;
const PANEL_ROW = 125;
const TWO_COL_WIDTH = STRIP_PAD * 2 + COL_W * 2 + COL_GAP;
const FIRST_ROW_Y = 118;
const PLAY_RESERVE = 205;

function slot(box: HudBox, dx: number, dy: number): HudSlot {
  return { x: box.x + dx, y: box.y + dy, w: box.w, h: box.h, s: 1 };
}

/**
 * Pin the shop strip to the right edge, the counters to the top-left and Play to the bottom-right.
 * `u` is the screen's UI scale: above 1 the strip becomes two columns of bigger buttons, when the screen is wide enough.
 */
export function hudLayout(view: ViewRect, u = 1): HudLayout {
  const height = Math.min(view.height, SAFE_HEIGHT);
  const fit = (height - 5) / (FIRST_ROW_Y + 3 * CARD_ROW + PLAY_RESERVE);
  const s = Math.min(u, fit);
  const left = { x: view.left, y: view.top, s: u };
  const skip: HudSlot = { x: view.left + SKIP_DESIGN.x * u, y: view.top + SKIP_DESIGN.y * u, w: SKIP_DESIGN.w * u, h: SKIP_DESIGN.h * u, s: u };
  const wide = view.right - TWO_COL_WIDTH * s >= DESIGN_STRIP_X + 10;
  if (s <= 1.001 || !wide) {
    const dx = view.right - 1600;
    const dy = view.top;
    const play = slot(PLAY_BOX, dx, view.bottom - 1200);
    return {
      u,
      s: 1,
      columns: 1,
      frame: { x: 1346 + dx, y: view.top - 60, w: 300, h: view.height + 120 },
      stripLeft: DESIGN_STRIP_X + dx,
      round: slot(ROUND_BOX, dx, dy),
      pause: slot(PAUSE_BOX, dx, dy),
      play,
      back: slot(BACK_BOX, dx, dy),
      move: slot(MOVE_BOX, dx, dy),
      header: slot(PANEL_HEADER, dx, dy),
      target: slot(TARGET_BOX, dx, dy),
      sell: slot(SELL_BOX, dx, dy),
      cards: [0, 1, 2, 3, 4].map((n) => slot(shopCardBox(n), dx, dy)),
      upgrades: [0, 1, 2].map((n) => slot(upgradeBox(n), dx, dy)),
      left: { ...left, s: 1 },
      ...backpackSlots(view, u),
      skip: { ...skip, x: view.left + SKIP_DESIGN.x, y: view.top + SKIP_DESIGN.y, w: SKIP_DESIGN.w, h: SKIP_DESIGN.h, s: 1 },
    };
  }
  const stripLeft = view.right - TWO_COL_WIDTH * s;
  const c0 = stripLeft + STRIP_PAD * s;
  const c1 = c0 + (COL_W + COL_GAP) * s;
  const top = view.top;
  const y0 = top + FIRST_ROW_Y * s;
  const box = (x: number, y: number, w: number, h: number): HudSlot => ({ x, y, w: w * s, h: h * s, s });
  return {
    u,
    s,
    columns: 2,
    frame: { x: stripLeft - 14 * s, y: view.top - 60, w: TWO_COL_WIDTH * s + 14 * s + 60, h: view.height + 120 },
    stripLeft,
    round: box(view.right - (110 + 124) * s, top + 10 * s, 124, 90),
    pause: box(view.right - 110 * s, top, 110, 110),
    play: box(view.right - 220 * s, view.bottom - (PLAY_RESERVE - 10) * s, 200, 190),
    back: box(c0, y0, 116, 110),
    move: box(c0 + 120 * s, y0, 110, 110),
    header: box(c0, y0 + PANEL_ROW * s, COL_W, 110),
    target: box(c0, y0 + 2 * PANEL_ROW * s, COL_W, 110),
    sell: box(c0, y0 + 3 * PANEL_ROW * s, COL_W, 110),
    cards: [0, 1, 2, 3, 4].map((n) =>
      box((n % 2 === 0 ? c0 : c1) + 9 * s, y0 + Math.floor(n / 2) * CARD_ROW * s, 212, 164),
    ),
    upgrades: [0, 1, 2].map((n) => box(c1, y0 + n * PANEL_ROW * s, COL_W, 120)),
    left,
    skip,
    ...backpackSlots(view, u),
  };
}
