/** Scroll maths for the About screen (pure, so it can be tested). */

export function maxScroll(contentHeight: number, viewHeight: number): number {
  return Math.max(0, contentHeight - viewHeight);
}

export function clampScroll(offset: number, contentHeight: number, viewHeight: number): number {
  return Math.min(Math.max(0, offset), maxScroll(contentHeight, viewHeight));
}

/** A block is drawn only when it fits wholly inside the window. */
export function blockVisible(top: number, height: number, scroll: number, viewHeight: number): boolean {
  const y = top - scroll;
  return y >= 0 && y + height <= viewHeight;
}
