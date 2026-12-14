import Phaser from 'phaser';

export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 1200;

export function fitScale(): Phaser.Types.Core.GameConfig['scale'] {
  return {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
  };
}
