import type { ViewRect } from '../view/viewport';
import { SAFE_CENTER } from '../view/viewport';
import { HUD_ART } from './icons';
import { insetRect } from './place';
import type { Rect } from './place';

/** Parts of a map card, in world units. The card is a painted wood frame around the picture, a name plank, and three stars. */
export const PLANK_HEIGHT = 64;
export const STAR_SIZE = 76;
export const CARD_GAP_INSIDE = 12;
export const CARD_MAX_WIDTH = 380;
export const CARD_MIN_WIDTH = 300;
/** Never smaller than this, so a card is always a big tap (at least 110 units in every direction). */
const MIN_CARD_WIDTH = 180;
export const GRID_GAP = 28;
/** Picture height as a share of the picture width. */
export const PICTURE_RATIO = 0.75;

const frameInset = (w: number, h: number): Rect => insetRect(w, h, HUD_ART.frame.content);

/** Height of a card that is this wide. */
export function cardHeightFor(width: number): number {
  const margins = HUD_ART.frame.content;
  const inner = (width - margins.l - margins.r) * PICTURE_RATIO + PLANK_HEIGHT + STAR_SIZE + CARD_GAP_INSIDE * 2;
  return inner + margins.t + margins.b;
}

/** The card width that makes a card exactly this tall. */
export function cardWidthFor(height: number): number {
  const margins = HUD_ART.frame.content;
  const inner = height - margins.t - margins.b - PLANK_HEIGHT - STAR_SIZE - CARD_GAP_INSIDE * 2;
  return inner / PICTURE_RATIO + margins.l + margins.r;
}

export interface CardRects {
  /** Picture, plank and stars, relative to the card's top-left. */
  picture: Rect;
  plank: Rect;
  stars: Rect;
}

/** Where each part sits inside a card of this size. The stack fills the frame's content area exactly. */
export function cardParts(width: number, height: number): CardRects {
  const area = frameInset(width, height);
  const pictureH = area.w * PICTURE_RATIO;
  const picture: Rect = { x: area.x, y: area.y, w: area.w, h: pictureH };
  const plank: Rect = { x: area.x + area.w * 0.04, y: picture.y + pictureH + CARD_GAP_INSIDE, w: area.w * 0.92, h: PLANK_HEIGHT };
  const stars: Rect = { x: area.x, y: plank.y + PLANK_HEIGHT + CARD_GAP_INSIDE, w: area.w, h: STAR_SIZE };
  return { picture, plank, stars };
}

export interface MapGrid {
  cols: number;
  rows: number;
  cardW: number;
  cardH: number;
  /** Center of each card, in order, left to right then top to bottom. */
  centers: { x: number; y: number }[];
}

/** Room kept above the cards and for the back button below them. */
const TOP_ROOM = 60;
const BOTTOM_ROOM = 260;
const SIDE_ROOM = 60;

/**
 * Lay the cards out for this screen: the arrangement (one row, two, or three) that makes the cards biggest.
 * Ten maps come out as five by two on every screen we show. Pure, so tests can check every screen shape.
 */
export function mapGridLayout(view: ViewRect, count: number): MapGrid {
  const regionTop = view.top + TOP_ROOM;
  const regionH = view.height - TOP_ROOM - BOTTOM_ROOM;
  const usableW = view.width - SIDE_ROOM * 2;

  let cols = count;
  let cardW = 0;
  for (let tryRows = 1; tryRows <= 3; tryRows++) {
    const tryCols = Math.ceil(count / tryRows);
    const byWidth = (usableW - GRID_GAP * (tryCols - 1)) / tryCols;
    const byHeight = cardWidthFor((regionH - GRID_GAP * (tryRows - 1)) / tryRows);
    const fit = Math.max(MIN_CARD_WIDTH, Math.min(CARD_MAX_WIDTH, byWidth, byHeight));
    // A strictly bigger card wins, so fewer rows are kept on ties.
    if (fit > cardW + 0.5) {
      cardW = fit;
      cols = tryCols;
    }
  }
  const rows = Math.ceil(count / cols);
  const cardH = cardHeightFor(cardW);
  const gridH = rows * cardH + (rows - 1) * GRID_GAP;
  const top = regionTop + (regionH - gridH) / 2;
  const centers: { x: number; y: number }[] = [];
  for (let n = 0; n < count; n++) {
    const row = Math.floor(n / cols);
    const inRow = Math.min(cols, count - row * cols);
    const col = n - row * cols;
    const rowW = inRow * cardW + (inRow - 1) * GRID_GAP;
    centers.push({
      x: SAFE_CENTER.x - rowW / 2 + cardW / 2 + col * (cardW + GRID_GAP),
      y: top + cardH / 2 + row * (cardH + GRID_GAP),
    });
  }
  return { cols, rows, cardW, cardH, centers };
}
