import Phaser from 'phaser';
import { audioBus } from './audio/audio';
import { unlockSpeech } from './audio/speech';
import { startUpdates } from './platform/update';
import { AnimalsDebugScene } from './render/scenes/AnimalsDebugScene';
import { BookScene } from './render/scenes/BookScene';
import { DebugScene } from './render/scenes/DebugScene';
import { DefeatScene } from './render/scenes/DefeatScene';
import { DifficultyScene } from './render/scenes/DifficultyScene';
import { GameScene } from './render/scenes/GameScene';
import { HudScene } from './render/scenes/HudScene';
import { MapSelectScene } from './render/scenes/MapSelectScene';
import { AboutScene } from './render/scenes/AboutScene';
import { ParentScene } from './render/scenes/ParentScene';
import { RotateScene } from './render/scenes/RotateScene';
import { PauseScene } from './render/scenes/PauseScene';
import { PreloadScene } from './render/scenes/PreloadScene';
import { SettingsScene } from './render/scenes/SettingsScene';
import { TitleScene } from './render/scenes/TitleScene';
import { VictoryScene } from './render/scenes/VictoryScene';
import { fillScale } from './render/scale';

startUpdates();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#2f5d27',
  banner: false,
  scale: fillScale(),
  scene: [
    PreloadScene,
    TitleScene,
    MapSelectScene,
    DifficultyScene,
    GameScene,
    HudScene,
    PauseScene,
    SettingsScene,
    AboutScene,
    VictoryScene,
    DefeatScene,
    ParentScene,
    DebugScene,
    BookScene,
    AnimalsDebugScene,
    RotateScene,
  ],
};

const game = new Phaser.Game(config);
// Any tap wakes the sound (iPad Safari only allows it after a gesture).
for (const name of ['pointerdown', 'pointerup', 'touchend', 'click']) {
  window.addEventListener(
    name,
    () => {
      audioBus.unlock();
      unlockSpeech();
    },
    { passive: true },
  );
}
// Dev server only: lets the browser checks find where things are on screen. Not in the build.
if (import.meta.env.DEV) {
  (window as unknown as { __leafguard: Phaser.Game }).__leafguard = game;
  (window as unknown as { __audio: typeof audioBus }).__audio = audioBus;
}
