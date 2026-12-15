import Phaser from 'phaser';
import { goTitle, releasePlayInput, startRun } from '../flow';
import { menuButton } from '../ui/menu';
import type { RunRequest } from '../flow';
import type { World } from '../../sim/world';

/** Resume, start over, settings, or home. The meadow stays frozen. */
export class PauseScene extends Phaser.Scene {
  private asking: 'restart' | 'home' | null = null;
  private askRoot: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: 'Pause', active: false });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('rgba(0,0,0,0)');
    const dim = this.add.rectangle(800, 600, 1600, 1200, 0x143018, 0.45);
    dim.setInteractive({ useHandCursor: false });

    const resume = menuButton(this, 560, 220, 480, 180, 0x43a047, () => this.resume());
    this.triangle(resume, 150, 90);
    resume.add(this.word('Resume', 230, 90, '#ffffff'));

    const restart = menuButton(this, 560, 430, 220, 160, 0xfff8e8, () => this.ask('restart'));
    this.loopIcon(restart, 110, 52);
    restart.add(this.word('Again', 110, 125, '#24501a'));

    const settings = menuButton(this, 820, 430, 220, 160, 0xfff8e8, () => this.openSettings());
    this.gearIcon(settings, 110, 52);
    settings.add(this.word('Settings', 110, 125, '#24501a'));

    const home = menuButton(this, 560, 620, 480, 150, 0x6d4c41, () => this.ask('home'));
    this.houseIcon(home, 150, 55);
    home.add(this.word('Home', 250, 75, '#ffffff'));

    this.events.once('shutdown', () => releasePlayInput(this));
  }

  private resume(): void {
    const world = this.registry.get('world') as World | undefined;
    const pausedRound = this.registry.get('pausedRound') === true;
    const speed = this.registry.get('resumeSpeed') === 3 ? 3 : 1;
    if (world && pausedRound) world.dispatch({ type: 'setSpeed', speed });
    if (this.scene.isActive('Hud')) this.scene.get('Hud').input.enabled = true;
    this.scene.stop();
  }

  private openSettings(): void {
    if (this.scene.isActive('Settings')) return;
    this.scene.launch('Settings');
  }

  private ask(kind: 'restart' | 'home'): void {
    if (this.asking) return;
    this.asking = kind;
    const plate = this.add.graphics();
    plate.fillStyle(0xfff8e8, 1);
    plate.fillRoundedRect(0, 0, 520, 220, 28);
    const root = this.add.container(540, 860, plate).setDepth(5);
    const yes = menuButton(this, 40, 50, 200, 120, 0x43a047, () => this.answer(true));
    const no = menuButton(this, 280, 50, 200, 120, 0xe53935, () => this.answer(false));
    root.add([yes, no]);
    this.mark(yes, true);
    this.mark(no, false);
    this.askRoot = root;
  }

  private answer(yes: boolean): void {
    const kind = this.asking;
    this.asking = null;
    this.askRoot?.destroy();
    this.askRoot = null;
    if (!yes || !kind) return;
    if (kind === 'home') {
      goTitle(this);
      return;
    }
    const world = this.registry.get('world') as World | undefined;
    const run: RunRequest = {
      mapId: world?.map.id ?? 'meadow',
      difficultyId: world?.difficultyId ?? 'easy',
      autosave: null,
    };
    startRun(this, run);
  }

  private loopIcon(root: Phaser.GameObjects.Container, x: number, y: number): void {
    const pen = this.add.graphics();
    pen.lineStyle(8, 0x2e7d32, 1);
    pen.strokeCircle(x, y, 28);
    pen.fillStyle(0x2e7d32, 1);
    pen.fillTriangle(x + 10, y - 36, x + 36, y - 20, x + 10, y - 4);
    root.add(pen);
  }

  private gearIcon(root: Phaser.GameObjects.Container, x: number, y: number): void {
    const pen = this.add.graphics();
    pen.fillStyle(0x2e7d32, 1);
    pen.fillCircle(x, y, 14);
    for (let n = 0; n < 6; n++) {
      const angle = (n / 6) * Math.PI * 2;
      pen.fillCircle(x + Math.cos(angle) * 26, y + Math.sin(angle) * 26, 7);
    }
    root.add(pen);
  }

  private houseIcon(root: Phaser.GameObjects.Container, x: number, y: number): void {
    const pen = this.add.graphics();
    pen.fillStyle(0xfff8e8, 1);
    pen.fillTriangle(x, y - 36, x - 40, y - 4, x + 40, y - 4);
    pen.fillRect(x - 24, y - 4, 48, 32);
    root.add(pen);
  }

  private word(label: string, x: number, y: number, color: string): Phaser.GameObjects.Text {
    return this.add.text(x, y, label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '32px',
      color,
    }).setOrigin(0.5);
  }

  private triangle(root: Phaser.GameObjects.Container, x: number, y: number): void {
    const pen = this.add.graphics();
    pen.fillStyle(0xffffff, 1);
    pen.fillTriangle(x - 28, y - 36, x - 28, y + 36, x + 36, y);
    root.add(pen);
  }

  private mark(root: Phaser.GameObjects.Container, check: boolean): void {
    const pen = this.add.graphics();
    pen.lineStyle(10, 0xffffff, 1);
    pen.beginPath();
    if (check) {
      pen.moveTo(70, 60);
      pen.lineTo(92, 84);
      pen.lineTo(136, 36);
    } else {
      pen.moveTo(70, 36);
      pen.lineTo(130, 84);
      pen.moveTo(130, 36);
      pen.lineTo(70, 84);
    }
    pen.strokePath();
    root.add(pen);
  }
}
