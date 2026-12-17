import type { DamageType } from '../data/schema';

export const ENEMY_CAPACITY = 4096;
export const PROJECTILE_CAPACITY = 2048;

export const MOD_SNEAKY = 1;
export const MOD_BOUNCY = 2;
export const MOD_HELMET = 4;

export class EnemyPool {
  readonly capacity = ENEMY_CAPACITY;
  readonly alive = new Uint8Array(ENEMY_CAPACITY);
  readonly uid = new Uint32Array(ENEMY_CAPACITY);
  readonly type = new Uint16Array(ENEMY_CAPACITY);
  readonly hp = new Float32Array(ENEMY_CAPACITY);
  readonly mods = new Uint8Array(ENEMY_CAPACITY);
  readonly distance = new Float32Array(ENEMY_CAPACITY);
  /** Which of the map's roads this gloop walks (a fork or two entrances give a map several). */
  readonly pathIndex = new Uint8Array(ENEMY_CAPACITY);
  readonly x = new Float32Array(ENEMY_CAPACITY);
  readonly y = new Float32Array(ENEMY_CAPACITY);
  readonly slowFactor = new Float32Array(ENEMY_CAPACITY);
  readonly slowUntil = new Float32Array(ENEMY_CAPACITY);
  readonly regrowTimer = new Float32Array(ENEMY_CAPACITY);
  readonly regrowCap = new Uint16Array(ENEMY_CAPACITY);
  /** Boss only: seconds until its next move (or until it comes out of hiding). */
  readonly bossTimer = new Float32Array(ENEMY_CAPACITY);
  /** 1 = hiding under a leaf pile: nothing can target or hurt it. */
  readonly hidden = new Uint8Array(ENEMY_CAPACITY);
  /** Boss only: 1 = in its shell (takes no damage) or dashing, depending on the boss's move. */
  readonly bossActive = new Uint8Array(ENEMY_CAPACITY);
  readonly aliveIndices: number[] = [];
  count = 0;
  private nextUid = 1;
  private readonly freeStack: number[] = [];
  private readonly indexPos: number[] = [];

  constructor() {
    for (let i = ENEMY_CAPACITY - 1; i >= 0; i--) this.freeStack.push(i);
    for (let i = 0; i < ENEMY_CAPACITY; i++) this.indexPos.push(-1);
    this.slowFactor.fill(1);
    this.regrowTimer.fill(-1);
  }

  alloc(): number {
    const index = this.freeStack.pop();
    if (index === undefined) return -1;
    this.alive[index] = 1;
    this.uid[index] = this.nextUid++;
    this.slowFactor[index] = 1;
    this.slowUntil[index] = 0;
    this.regrowTimer[index] = -1;
    this.mods[index] = 0;
    this.hidden[index] = 0;
    this.bossActive[index] = 0;
    this.bossTimer[index] = 0;
    this.hp[index] = 0;
    this.distance[index] = 0;
    this.pathIndex[index] = 0;
    this.indexPos[index] = this.aliveIndices.length;
    this.aliveIndices.push(index);
    this.count++;
    return index;
  }

  free(index: number): void {
    if (this.alive[index] !== 1) return;
    this.alive[index] = 0;
    const pos = this.indexPos[index] ?? -1;
    const last = this.aliveIndices.pop();
    if (last !== undefined && last !== index && pos >= 0) {
      this.aliveIndices[pos] = last;
      this.indexPos[last] = pos;
    }
    this.indexPos[index] = -1;
    this.freeStack.push(index);
    this.count--;
  }
}

export class ProjectilePool {
  readonly capacity = PROJECTILE_CAPACITY;
  readonly alive = new Uint8Array(PROJECTILE_CAPACITY);
  readonly x = new Float32Array(PROJECTILE_CAPACITY);
  readonly y = new Float32Array(PROJECTILE_CAPACITY);
  readonly vx = new Float32Array(PROJECTILE_CAPACITY);
  readonly vy = new Float32Array(PROJECTILE_CAPACITY);
  readonly radius = new Float32Array(PROJECTILE_CAPACITY);
  readonly traveled = new Float32Array(PROJECTILE_CAPACITY);
  readonly maxTravel = new Float32Array(PROJECTILE_CAPACITY);
  readonly pierce = new Uint16Array(PROJECTILE_CAPACITY);
  readonly hits = new Uint16Array(PROJECTILE_CAPACITY);
  readonly splashRadius = new Float32Array(PROJECTILE_CAPACITY);
  readonly damage = new Float32Array(PROJECTILE_CAPACITY);
  readonly slowFactor = new Float32Array(PROJECTILE_CAPACITY);
  readonly slowDuration = new Float32Array(PROJECTILE_CAPACITY);
  readonly blimpBonus = new Float32Array(PROJECTILE_CAPACITY);
  readonly seesSneaky = new Uint8Array(PROJECTILE_CAPACITY);
  readonly slowsBlimps = new Uint8Array(PROJECTILE_CAPACITY);
  /** 1 = arc shell: fly to the end, then explode, and hit nothing on the way. */
  readonly arc = new Uint8Array(PROJECTILE_CAPACITY);
  readonly damageType: DamageType[] = new Array(PROJECTILE_CAPACITY);
  readonly hitUids: number[][] = [];
  readonly aliveIndices: number[] = [];
  count = 0;
  private readonly freeStack: number[] = [];
  private readonly indexPos: number[] = [];

  constructor() {
    for (let i = PROJECTILE_CAPACITY - 1; i >= 0; i--) this.freeStack.push(i);
    for (let i = 0; i < PROJECTILE_CAPACITY; i++) {
      this.indexPos.push(-1);
      this.hitUids.push([]);
      this.damageType[i] = 'poke';
    }
  }

  alloc(): number {
    const index = this.freeStack.pop();
    if (index === undefined) return -1;
    this.alive[index] = 1;
    this.hits[index] = 0;
    this.traveled[index] = 0;
    this.arc[index] = 0;
    this.hitUids[index]!.length = 0;
    this.indexPos[index] = this.aliveIndices.length;
    this.aliveIndices.push(index);
    this.count++;
    return index;
  }

  free(index: number): void {
    if (this.alive[index] !== 1) return;
    this.alive[index] = 0;
    const pos = this.indexPos[index] ?? -1;
    const last = this.aliveIndices.pop();
    if (last !== undefined && last !== index && pos >= 0) {
      this.aliveIndices[pos] = last;
      this.indexPos[last] = pos;
    }
    this.indexPos[index] = -1;
    this.freeStack.push(index);
    this.count--;
  }
}
