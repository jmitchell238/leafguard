import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import { BootScene } from './render/scenes/BootScene';

registerSW({ immediate: true });

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 1600,
  height: 1200,
  backgroundColor: '#CDE8B0',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene],
};

new Phaser.Game(config);
