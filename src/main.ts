import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import { GameScene } from './render/scenes/GameScene';
import { HudScene } from './render/scenes/HudScene';
import { PreloadScene } from './render/scenes/PreloadScene';
import { SettingsScene } from './render/scenes/SettingsScene';
import { fitScale } from './render/scale';

registerSW({ immediate: true });

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#CDE8B0',
  scale: fitScale(),
  scene: [PreloadScene, GameScene, HudScene, SettingsScene],
};

new Phaser.Game(config);
