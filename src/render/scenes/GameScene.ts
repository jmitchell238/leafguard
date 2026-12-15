import Phaser from 'phaser';
import { loadGameData } from '../../data/load';
import { FixedStepper, STEP } from '../../sim/loop';
import { World } from '../../sim/world';
import { ActorView } from '../view/actors';
import { drawBoard } from '../view/board';

/** The meadow and the round. The shop lives in HudScene. */
export class GameScene extends Phaser.Scene {
  private readonly stepper = new FixedStepper();
  private world!: World;
  private actors!: ActorView;
  private idleFor = 0;

  constructor() {
    super('Game');
  }

  create(): void {
    const data = loadGameData();
    const map = data.mapsById.get('meadow');
    if (!map) throw new Error('data/maps/meadow.json: meadow: missing map');
    this.world = new World(data, 'meadow', 'easy');
    this.stepper.speed = 1;
    drawBoard(this, this.world, map);
    this.actors = new ActorView(this);
    this.registry.set('world', this.world);
    this.registry.set('rangeUid', 0);
    this.scene.launch('Hud');
  }

  update(_time: number, delta: number): void {
    this.stepper.speed = this.world.speed;
    const steps = this.stepper.advance(delta / 1000);
    for (let n = 0; n < steps; n++) this.world.tick(STEP);
    const rangeUid = Number(this.registry.get('rangeUid') ?? 0);
    this.actors.sync(this.world, rangeUid);
    if (this.world.autoStart && this.world.phase === 'idle') {
      this.idleFor += delta / 1000;
      if (this.idleFor >= 1.5) {
        this.idleFor = 0;
        this.world.dispatch({ type: 'startRound' });
      }
    } else {
      this.idleFor = 0;
    }
  }
}
