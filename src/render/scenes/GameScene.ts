import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import type { MapDef } from '../../data/schema';
import { FixedStepper, STEP } from '../../sim/loop';
import { World } from '../../sim/world';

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
  private gloops!: Phaser.GameObjects.Graphics;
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

  private drawGloops(): void {
    this.gloops.clear();
    this.drawFriends();
    const pool = this.world.enemies;
    for (const index of pool.aliveIndices) {
      const def = this.world.enemyList[pool.type[index]!]!;
      const color = Number.parseInt(def.color.slice(1), 16);
      this.gloops.fillStyle(color, 1);
      this.gloops.fillCircle(pool.x[index]!, pool.y[index]!, def.radius);
      this.gloops.lineStyle(3, 0x24501a, 0.35);
      this.gloops.strokeCircle(pool.x[index]!, pool.y[index]!, def.radius);
    }
    this.drawShots();
    this.drawRange();
  }

  private drawFriends(): void {
    for (const tower of this.world.towers) {
      const def = this.world.towersById.get(tower.towerId);
      const size = (def?.footprint ?? 28) * 2;
      const color = Number.parseInt((def?.color ?? '#8D6E63').slice(1), 16);
      this.gloops.fillStyle(color, 1);
      this.gloops.fillRect(tower.x - size / 2, tower.y - size / 2, size, size);
      this.gloops.lineStyle(4, 0x24501a, 1);
      this.gloops.strokeRect(tower.x - size / 2, tower.y - size / 2, size, size);
    }
  }

  private drawShots(): void {
    const pool = this.world.projectiles;
    this.gloops.fillStyle(0x3e2723, 1);
    for (const index of pool.aliveIndices) {
      this.gloops.fillCircle(pool.x[index]!, pool.y[index]!, 6);
    }
  }

  private drawRange(): void {
    const tower = this.world.towers.find((entry) => entry.uid === this.rangeUid);
    if (!tower) return;
    this.gloops.lineStyle(4, 0x2e7d32, 0.9);
    this.gloops.strokeCircle(tower.x, tower.y, tower.attack.range);
  }

  private refreshStats(): void {
    const speed = this.world.speed === 0 ? 'pause' : `x${this.world.speed}`;
    this.stats.setText(`Seeds ${this.world.seeds}   Hearts ${this.world.hearts}   Round ${this.world.round}   ${speed}`);
  }

  private makeButton(x: number, y: number, label: string, onPress: () => void): Phaser.GameObjects.Rectangle {
    this.hud.push({ x, y, w: 200, h: 110 });
    const button = this.add.rectangle(x + 100, y + 55, 200, 110, 0xf4f0c8).setInteractive({ useHandCursor: false });
    button.setStrokeStyle(6, 0x24501a);
    const text = this.add.text(x + 100, y + 55, label, {
      fontFamily: 'Arial, sans-serif',
      fontSize: label.length > 4 ? '32px' : '48px',
      color: '#24501a',
    }).setOrigin(0.5);
    button.on('pointerdown', onPress);
    text.setInteractive().on('pointerdown', onPress);
    return button;
  }
}
