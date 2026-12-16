import Phaser from 'phaser';
import { MAX_VIEW_WIDTH, SAFE_HEIGHT, SAFE_WIDTH } from './view/viewport';

export const WORLD_WIDTH = SAFE_WIDTH;
export const WORLD_HEIGHT = SAFE_HEIGHT;

/**
 * Fill the whole screen. The 1600 x 1200 safe area keeps all the play;
 * the canvas grows past it on one side (see ADR 0019). Screens wider than 21:9 get plain bars.
 */
export function fillScale(): Phaser.Types.Core.GameConfig['scale'] {
  return {
    mode: Phaser.Scale.EXPAND,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: SAFE_WIDTH,
    height: SAFE_HEIGHT,
    // Height is not held at the board's limit: an upright screen gets the tall canvas for the "turn me sideways" card.
    max: { width: MAX_VIEW_WIDTH, height: 4000 },
  };
}
