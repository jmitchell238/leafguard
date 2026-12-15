/** How many confetti bits a pop shows. Zero means no particles and no flashes. */
export function particleCount(scale: number): number {
  if (!Number.isFinite(scale) || scale <= 0) return 0;
  const clamped = Math.min(100, scale);
  return Math.max(1, Math.round(6 * (clamped / 100)));
}
