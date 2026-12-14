import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import type { MapDef } from '../../data/schema';
import { FixedStepper, STEP } from '../../sim/loop';
import { World } from '../../sim/world';

/** Temporary view: the meadow, the path, and the gloops walking it. */
export class GameScene extends Phaser.Scene {
  private readonly stepper = new FixedStepper();
  private world!: World;
  private map!: MapDef;
  private gloops!: Phaser.GameObjects.Graphics;
  private stats!: Phaser.GameObjects.Text;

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

    this.add.rectangle(800, 600, 1600, 1200, 0x8fcb6b);
    this.drawPath();
    this.drawTreehouse();
    this.gloops = this.add.graphics();
    this.stats = this.add.text(560, 28, '', {
      fontFamily: 'Arial, sans-serif',
      fontSize: '42px',
      color: '#24501a',
    });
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
    this.refreshStats();
  }

  update(_time: number, delta: number): void {
    const steps = this.stepper.advance(delta / 1000);
    for (let n = 0; n < steps; n++) this.world.tick(STEP);
    this.drawGloops();
    this.refreshStats();
  }

  private drawPath(): void {
    const graphics = this.add.graphics();
    graphics.lineStyle(this.map.trackWidth, 0xc4a574, 1);
    const start = this.world.path.pointAt(0);
    graphics.beginPath();
    graphics.moveTo(start[0], start[1]);
    const length = this.world.path.length;
    for (let distance = 20; distance <= length; distance += 20) {
      const point = this.world.path.pointAt(distance);
      graphics.lineTo(point[0], point[1]);
    }
    const end = this.world.path.pointAt(length);
    graphics.lineTo(end[0], end[1]);
    graphics.strokePath();
  }

  private drawTreehouse(): void {
    const { x, y } = this.map.treehouse;
    this.add.rectangle(x, y - 30, 90, 70, 0x8d6e63);
    this.add.triangle(x, y - 80, 0, 40, 70, 40, 35, 0, 0x6d9b4a);
  }

  private drawGloops(): void {
    this.gloops.clear();
    const pool = this.world.enemies;
    for (const index of pool.aliveIndices) {
      const def = this.world.enemyList[pool.type[index]!]!;
      const color = Number.parseInt(def.color.slice(1), 16);
      this.gloops.fillStyle(color, 1);
      this.gloops.fillCircle(pool.x[index]!, pool.y[index]!, def.radius);
      this.gloops.lineStyle(3, 0x24501a, 0.35);
      this.gloops.strokeCircle(pool.x[index]!, pool.y[index]!, def.radius);
    }
  }

  private refreshStats(): void {
    const speed = this.world.speed === 0 ? 'pause' : `x${this.world.speed}`;
    this.stats.setText(`Seeds ${this.world.seeds}   Hearts ${this.world.hearts}   Round ${this.world.round}   ${speed}`);
  }

  private makeButton(x: number, y: number, label: string, onPress: () => void): void {
    const button = this.add.rectangle(x + 100, y + 55, 200, 110, 0xf4f0c8).setInteractive({ useHandCursor: false });
    button.setStrokeStyle(6, 0x24501a);
    const text = this.add.text(x + 100, y + 55, label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: '48px',
      color: '#24501a',
    }).setOrigin(0.5);
    button.on('pointerdown', onPress);
    text.setInteractive().on('pointerdown', onPress);
  }
}
