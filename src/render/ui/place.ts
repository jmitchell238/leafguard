/** Small pure helpers so every picture and number is placed from box geometry, not magic offsets. */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Margins from the left, top, right and bottom edges of a picture. */
export interface Margins {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** The rectangle left inside a box after taking the margins off. */
export function insetRect(w: number, h: number, m: Margins): Rect {
  return { x: m.l, y: m.t, w: w - m.l - m.r, h: h - m.t - m.b };
}

export function centerOf(rect: Rect): { x: number; y: number } {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

/**
 * Left edges for a row of items (with a gap between each) so the whole group is centered on `center`.
 * Returns one left edge per width.
 */
export function centerGroup(widths: readonly number[], gap: number, center: number): number[] {
  const total = widths.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, widths.length - 1);
  let x = center - total / 2;
  return widths.map((w) => {
    const left = x;
    x += w + gap;
    return left;
  });
}

/** Centers of `count` equal cells that fill `span` starting at `start`. */
export function cellCenters(count: number, start: number, span: number): number[] {
  return Array.from({ length: count }, (_, n) => start + (span * (n + 0.5)) / count);
}

/** Top edges for blocks stacked inside an area, with equal space above, below and (gap) between. */
export function stackTops(areaTop: number, areaHeight: number, heights: readonly number[], gap: number): number[] {
  const total = heights.reduce((sum, h) => sum + h, 0) + gap * Math.max(0, heights.length - 1);
  let y = areaTop + (areaHeight - total) / 2;
  return heights.map((h) => {
    const top = y;
    y += h + gap;
    return top;
  });
}

/**
 * Canvas text sits a little high when it has no descenders (digits, capitals).
 * Add this to the y of centered text to bring it to the optical middle.
 */
export function opticalY(size: number): number {
  return size * 0.06;
}
