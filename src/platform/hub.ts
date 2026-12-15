/** The only page the game is allowed to open. */
export const HUB_URL = 'https://jmitchell238.github.io/arcade-hub/';

export function goHub(): void {
  window.location.assign(HUB_URL);
}

export function starCount(flags: { easy: boolean; normal: boolean } | undefined): number {
  if (!flags) return 0;
  return (flags.easy ? 1 : 0) + (flags.normal ? 1 : 0);
}
