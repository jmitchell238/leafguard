import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import type { MapDef } from '../../data/schema';
import { FixedStepper, STEP } from '../../sim/loop';
import { World } from '../../sim/world';
import { ActorView } from '../view/actors';
import { drawBoard } from '../view/board';

const FRIENDS = [
  { id: 'acorn_squirrel', label: 'Squirrel' },
  { id: 'porcupine_pal', label: 'Quills' },
  { id: 'thunderclap_bear', label: 'Bear' },
  { id: 'snowball_penguin', label: 'Snow' },
  { id: 'honey_bee', label: 'Bee' },
] as const;

interface HudBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Temporary view: the meadow, the path, the gloops, and the five friends. */
export class GameScene extends Phaser.Scene {
  private readonly stepper = new FixedStepper();
  private world!: World;
  private map!: MapDef;
  private actors!: ActorView;
  private stats!: Phaser.GameObjects.Text;
  private selectedId: string | null = null;
  private rangeUid = 0;
  private readonly hud: HudBox[] = [];
  private readonly friendButtons: Phaser.GameObjects.Rectangle[] = [];

  constructor() {
    super('Game');
  }

  create(): void {
    const data = loadGameData();
    const map = data.mapsById.get('meadow');
    if (!map) throw new Error('data/maps/meadow.json: meadow: missing map');
    this.map = map;
    this.world = new World(data, 'meadow', 'easy');
    this.stepper.speed = 1;

    drawBoard(this, this.world, this.map);
    this.actors = new ActorView(this);
    this.stats = this.add.text(560, 28, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '42px',
      color: '#24501a',
    }).setDepth(10);
    this.makeButton(70, 24, 'Play', () => {
      this.world.dispatch({ type: 'startRound' });
    });
    this.makeButton(300, 24, 'Fast', () => {
      const speed = this.stepper.speed === 3 ? 1 : 3;
      this.stepper.speed = speed;
      this.world.dispatch({ type: 'setSpeed', speed });
    });
    this.input.keyboard?.on('keydown-SPACE', () => {
      this.world.dispatch({ type: 'startRound' });
    });
    FRIENDS.forEach((friend, index) => {
      const button = this.makeButton(1388, 150 + index * 120, friend.label, () => this.selectFriend(index));
      this.friendButtons.push(button);
    });
    this.input.keyboard?.on('keydown', (event: { key: string }) => {
      const index = ['1', '2', '3', '4', '5'].indexOf(event.key);
      if (index >= 0) this.selectFriend(index);
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (!this.selectedId) return;
      if (this.inHud(pointer.worldX, pointer.worldY)) return;
      const result = this.world.dispatch({
        type: 'placeTower',
        towerId: this.selectedId,
        x: pointer.worldX,
        y: pointer.worldY,
      });
      if (result.ok && result.towerUid !== undefined) this.rangeUid = result.towerUid;
    });
    this.refreshStats();
  }

  update(_time: number, delta: number): void {
    const steps = this.stepper.advance(delta / 1000);
    for (let n = 0; n < steps; n++) this.world.tick(STEP);
    this.actors.sync(this.world, this.rangeUid);
    this.world.events.length = 0;
    this.refreshStats();
  }

  private selectFriend(index: number): void {
    const friend = FRIENDS[index];
    if (!friend) return;
    this.selectedId = friend.id;
    this.friendButtons.forEach((button, buttonIndex) => {
      button.setStrokeStyle(buttonIndex === index ? 10 : 6, buttonIndex === index ? 0xf4c430 : 0x24501a);
    });
    this.refreshStats();
  }

  private inHud(x: number, y: number): boolean {
    return this.hud.some((box) => x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h);
  }

  private refreshStats(): void {
    const speed = this.world.speed === 0 ? 'pause' : `x${this.world.speed}`;
    this.stats.setText(`Seeds ${this.world.seeds}   Hearts ${this.world.hearts}   Round ${this.world.round}   ${speed}`);
  }

  private makeButton(x: number, y: number, label: string, onPress: () => void): Phaser.GameObjects.Rectangle {
    this.hud.push({ x, y, w: 200, h: 110 });
    const button = this.add.rectangle(x + 100, y + 55, 200, 110, 0xf4f0c8).setInteractive({ useHandCursor: false });
    button.setStrokeStyle(6, 0x24501a);
    button.setDepth(10);
    const text = this.add.text(x + 100, y + 55, label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: label.length > 4 ? '32px' : '48px',
      color: '#24501a',
    }).setOrigin(0.5).setDepth(11);
    button.on('pointerdown', onPress);
    text.setInteractive().on('pointerdown', onPress);
    return button;
  }
}
