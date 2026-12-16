import Phaser from 'phaser';
import { registerSW } from 'virtual:pwa-register';
import { DefeatScene } from './render/scenes/DefeatScene';
import { DifficultyScene } from './render/scenes/DifficultyScene';
import { GameScene } from './render/scenes/GameScene';
import { HudScene } from './render/scenes/HudScene';
import { MapSelectScene } from './render/scenes/MapSelectScene';
import { ParentScene } from './render/scenes/ParentScene';
import { PauseScene } from './render/scenes/PauseScene';
import { PreloadScene } from './render/scenes/PreloadScene';
import { SettingsScene } from './render/scenes/SettingsScene';
import { TitleScene } from './render/scenes/TitleScene';
import { VictoryScene } from './render/scenes/VictoryScene';
import { fitScale } from './render/scale';

registerSW({ immediate: true });

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#CDE8B0',
  banner: false,
  scale: fitScale(),
  scene: [
    PreloadScene,
    TitleScene,
    MapSelectScene,
    DifficultyScene,
    GameScene,
    HudScene,
    PauseScene,
    SettingsScene,
    VictoryScene,
    DefeatScene,
    ParentScene,
  ],
};

new Phaser.Game(config);
