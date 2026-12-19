/** Pure button choice for the win screen. No Phaser. */
export interface VictoryButton {
  id: 'home' | 'next' | 'again';
  /** Centre offset from the middle of the board. */
  dx: number;
  /** Button size in world units. */
  diameter: number;
  /** 'row' sits at the top of the button row; 'bottom' lines its bottom up with the big button's bottom. */
  align: 'row' | 'bottom';
}

export const NEXT_SIZE = 260;
const SMALL_SIZE = 160;
const SMALL_EDGE = 300;
const PAIR_SIZE = 220;
const PAIR_EDGE = 160;

/** A map with another map after it offers Next (big, bouncing) with small Home and Again. The last map has an even Home/Again pair. */
export function victoryButtons(hasNext: boolean): VictoryButton[] {
  if (hasNext) {
    return [
      { id: 'home', dx: -SMALL_EDGE, diameter: SMALL_SIZE, align: 'bottom' },
      { id: 'next', dx: 0, diameter: NEXT_SIZE, align: 'row' },
      { id: 'again', dx: SMALL_EDGE, diameter: SMALL_SIZE, align: 'bottom' },
    ];
  }
  return [
    { id: 'home', dx: -PAIR_EDGE, diameter: PAIR_SIZE, align: 'bottom' },
    { id: 'again', dx: PAIR_EDGE, diameter: PAIR_SIZE, align: 'bottom' },
  ];
}

/** Heights stacked on the win board: title, star card, an optional sticker strip, then the buttons. */
export const STICKER_STRIP = 140;

export function victoryStack(hasStickers: boolean, titleH: number, cardH: number, buttonsH: number): { heights: number[]; gap: number } {
  return hasStickers
    ? { heights: [titleH, cardH, STICKER_STRIP, buttonsH], gap: 24 }
    : { heights: [titleH, cardH, buttonsH], gap: 40 };
}

/** Centres and size for the stickers earned in this win: one row, shrinking only when there are many. */
export function stickerRow(count: number, cx: number, width: number, size = 124, gap = 16): { xs: number[]; size: number } {
  if (count <= 0) return { xs: [], size };
  const fit = Math.min(size, (width - gap * (count - 1)) / count);
  const total = fit * count + gap * (count - 1);
  const first = cx - total / 2 + fit / 2;
  return { xs: Array.from({ length: count }, (_, n) => first + n * (fit + gap)), size: fit };
}
