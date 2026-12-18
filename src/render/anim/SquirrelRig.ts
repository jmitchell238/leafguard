import Phaser from 'phaser';
import rigJson from '../../../public/assets/anim/squirrel_rig.json';
import { ATTACK_MS, attackPose, idlePose, type RigPose } from './animMath';

/** Texture key for one cut part, e.g. squirrel_part/head. */
export function partKey(file: string): string {
  return `squirrel_part/${file}`;
}

/** The parts the rig needs, for loading. */
export const RIG_PART_FILES: readonly string[] = rigJson.parts.map((part) => part.file);

interface PartDef {
  name: string;
  file: string;
  x: number;
  y: number;
  ox: number;
  oy: number;
  z: number;
}

const PART = new Map<string, PartDef>(rigJson.parts.map((part) => [part.name, part as PartDef]));

function def(name: string): PartDef {
  const part = PART.get(name);
  if (!part) throw new Error(`squirrel rig part missing: ${name}`);
  return part;
}

/** Where the thrown acorn leaves the paw and where it lands, in rig units from the feet (y is up-negative). */
const RELEASE = { x: 175, y: -265 };
const LANDING = { x: 560, y: -215 };
const ARC = 110;

/**
 * The squirrel built from separate painted parts (tail, back arm, body, head, front arm, acorn) in a Phaser Container.
 * Every part turns about its own joint (tail base, neck, shoulders), and the parts overlap a little so no gap shows.
 * The container's origin is the squirrel's feet. Call `update(deltaMs)` every frame.
 */
export class SquirrelRig {
  readonly root: Phaser.GameObjects.Container;
  private readonly upper: Phaser.GameObjects.Container;
  private readonly tail: Phaser.GameObjects.Image;
  private readonly head: Phaser.GameObjects.Image;
  private readonly armBack: Phaser.GameObjects.Image;
  private readonly armFront: Phaser.GameObjects.Container;
  private readonly heldAcorn: Phaser.GameObjects.Image;
  private readonly flyingAcorn: Phaser.GameObjects.Image;
  private idleMs = 0;
  private attackMs = -1;

  constructor(scene: Phaser.Scene, x: number, y: number, scale: number) {
    this.root = scene.add.container(x, y).setScale(scale);
    this.upper = scene.add.container(0, 0);
    this.root.add(this.upper);

    const placed = (name: string): Phaser.GameObjects.Image => {
      const part = def(name);
      return scene.add.image(part.x, part.y, partKey(part.file)).setOrigin(part.ox, part.oy);
    };
    this.tail = placed('tail');
    const body = placed('body');
    this.head = placed('head');
    this.armBack = placed('arm_back');

    // The front arm and the acorn it holds turn together about the shoulder.
    const arm = def('arm_front');
    const acorn = def('acorn');
    this.armFront = scene.add.container(arm.x, arm.y);
    this.armFront.add(scene.add.image(0, 0, partKey(arm.file)).setOrigin(arm.ox, arm.oy));
    this.heldAcorn = scene.add.image(acorn.x - arm.x, acorn.y - arm.y, partKey(acorn.file)).setOrigin(acorn.ox, acorn.oy);
    this.armFront.add(this.heldAcorn);

    // Parts draw in the order of their z: tail, body, head, back arm, front arm.
    const order = [this.tail, body, this.head, this.armBack, this.armFront];
    this.upper.add(order);

    this.flyingAcorn = scene.add.image(RELEASE.x, RELEASE.y, partKey(acorn.file)).setVisible(false);
    this.root.add(this.flyingAcorn);
    this.apply(idlePose(0));
  }

  get attacking(): boolean {
    return this.attackMs >= 0;
  }

  /** Start the throw once. The squirrel goes back to idle by itself. */
  attack(): void {
    this.attackMs = 0;
  }

  /** Go straight back to the idle loop. */
  idle(): void {
    this.attackMs = -1;
  }

  update(deltaMs: number): void {
    this.idleMs += deltaMs;
    if (this.attackMs >= 0) {
      this.attackMs += deltaMs;
      if (this.attackMs >= ATTACK_MS) this.attackMs = -1;
    }
    this.apply(this.attackMs >= 0 ? attackPose(this.attackMs / ATTACK_MS, this.idleMs) : idlePose(this.idleMs));
  }

  destroy(): void {
    this.root.destroy();
  }

  private apply(pose: RigPose): void {
    this.upper.setRotation(Phaser.Math.DegToRad(pose.lean));
    this.upper.setScale(1, pose.bodyScaleY);
    this.tail.setRotation(Phaser.Math.DegToRad(pose.tailAngle));
    this.head.setRotation(Phaser.Math.DegToRad(pose.headAngle));
    this.head.y = def('head').y + pose.headLift;
    this.armBack.setRotation(Phaser.Math.DegToRad(pose.armBackAngle));
    this.armFront.setRotation(Phaser.Math.DegToRad(pose.armFrontAngle));
    this.armFront.setScale(pose.armFrontScale, 1);
    this.heldAcorn.setVisible(pose.holdingAcorn);
    this.heldAcorn.setScale(1 / pose.armFrontScale, 1);
    const f = pose.flight;
    this.flyingAcorn.setVisible(f > 0);
    if (f > 0) {
      this.flyingAcorn.setPosition(
        Phaser.Math.Linear(RELEASE.x, LANDING.x, f),
        Phaser.Math.Linear(RELEASE.y, LANDING.y, f) - ARC * Math.sin(Math.PI * f),
      );
      this.flyingAcorn.setRotation(f * Math.PI * 4);
      this.flyingAcorn.setAlpha(f > 0.85 ? (1 - f) / 0.15 : 1);
    }
  }
}
