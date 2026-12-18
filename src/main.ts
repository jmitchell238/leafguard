import Phaser from 'phaser';
import { audioBus } from './audio/audio';
import { registerSW } from 'virtual:pwa-register';
import { DebugScene } from './render/scenes/DebugScene';
import { DefeatScene } from './render/scenes/DefeatScene';
import { DifficultyScene } from './render/scenes/DifficultyScene';
import { GameScene } from './render/scenes/GameScene';
import { HudScene } from './render/scenes/HudScene';
import { MapSelectScene } from './render/scenes/MapSelectScene';
import { ParentScene } from './render/scenes/ParentScene';
import { RotateScene } from './render/scenes/RotateScene';
import { PauseScene } from './render/scenes/PauseScene';
import { PreloadScene } from './render/scenes/PreloadScene';
import { SettingsScene } from './render/scenes/SettingsScene';
import { TitleScene } from './render/scenes/TitleScene';
import { VictoryScene } from './render/scenes/VictoryScene';
import { fillScale } from './render/scale';

// autoUpdate reloads the page as soon as a new version takes over. The iPad only looks for one
// when the app is opened fresh, so also look each time the game comes back to the screen and every 10 minutes.
registerSW({
  immediate: true,
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    const check = (): void => { void registration.update().catch(() => undefined); };
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
    setInterval(check, 10 * 60 * 1000);
  },
});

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
    VictoryScene,
    DefeatScene,
    ParentScene,
    DebugScene,
    RotateScene,
  ],
};

const game = new Phaser.Game(config);
// Any tap wakes the sound (iPad Safari only allows it after a gesture).
for (const name of ['pointerdown', 'pointerup', 'touchend', 'click']) {
  window.addEventListener(name, () => audioBus.unlock(), { passive: true });
}
// Dev server only: lets the browser checks find where things are on screen. Not in the build.
if (import.meta.env.DEV) {
  (window as unknown as { __leafguard: Phaser.Game }).__leafguard = game;
  (window as unknown as { __audio: typeof audioBus }).__audio = audioBus;
}
