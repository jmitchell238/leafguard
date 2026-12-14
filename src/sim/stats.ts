import type { EnemyDef, EnemyMods } from '../data/schema';
import { MOD_BOUNCY, MOD_HELMET, MOD_SNEAKY } from './pools';

export function modsToBits(mods: EnemyMods | undefined): number {
  let bits = 0;
  if (mods?.sneaky) bits |= MOD_SNEAKY;
  if (mods?.bouncy) bits |= MOD_BOUNCY;
  if (mods?.helmet) bits |= MOD_HELMET;
  return bits;
}

export function inheritMods(bits: number, child: EnemyDef): number {
  let next = 0;
  if ((bits & MOD_SNEAKY) !== 0 && child.allowedMods.includes('sneaky')) next |= MOD_SNEAKY;
  if ((bits & MOD_BOUNCY) !== 0 && child.allowedMods.includes('bouncy')) next |= MOD_BOUNCY;
  if ((bits & MOD_HELMET) !== 0 && child.allowedMods.includes('helmet')) next |= MOD_HELMET;
  return next;
}

/** Hit points of one layer after difficulty and helmet. */
export function layerHp(def: EnemyDef, bits: number, blimpHpMult: number): number {
  let hp = def.isBlimp ? Math.round(def.hp * blimpHpMult) : def.hp;
  if ((bits & MOD_HELMET) !== 0) hp *= 2;
  return hp;
}

/** Full current RBE of this enemy type, including children and mods. */
export function fullRbe(
  def: EnemyDef,
  bits: number,
  blimpHpMult: number,
  byId: ReadonlyMap<string, EnemyDef>,
): number {
  let total = layerHp(def, bits, blimpHpMult);
  for (const child of def.children) {
    const childDef = byId.get(child.id);
    if (!childDef) continue;
    total += child.count * fullRbe(childDef, inheritMods(bits, childDef), blimpHpMult, byId);
  }
  return total;
}

/** Hearts this live enemy is worth if it leaks right now. */
export function currentRbe(
  def: EnemyDef,
  bits: number,
  hpLeft: number,
  blimpHpMult: number,
  byId: ReadonlyMap<string, EnemyDef>,
): number {
  const full = fullRbe(def, bits, blimpHpMult, byId);
  return hpLeft + (full - layerHp(def, bits, blimpHpMult));
}
