/** The only page the game is allowed to open. */
export const HUB_URL = 'https://jmitchell238.github.io/arcade-hub/';

export function goHub(): void {
  window.location.assign(HUB_URL);
}
