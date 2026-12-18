import type { AttackDef, Effect, EnemyDef, EnemyMods, UpgradeDef } from '../data/schema';

/** Nearest multiple of 5. Used for Easy prices. */
export function round5(value: number): number {
  return Math.round(value / 5) * 5;
}

/** Seeds returned when a friend is sold: the difficulty's sellRate of everything paid, rounded down. */
export function sellRefund(paid: number, sellRate: number): number {
  return Math.floor(paid * sellRate + 1e-9);
}
import { MOD_BOUNCY, MOD_HELMET, MOD_SNEAKY } from './pools';

/** A fresh attack with these upgrades applied, in order, on a copy of the base. */
export function applyUpgrades(base: AttackDef, upgrades: readonly UpgradeDef[]): AttackDef {
  const attack: AttackDef = { ...base };
  for (const upgrade of upgrades) {
    for (const effect of upgrade.effects) applyEffect(attack, effect);
  }
  return attack;
}

function applyEffect(attack: AttackDef, effect: Effect): void {
  const stat = effect.stat;
  if (stat === 'seesSneaky' || stat === 'slowsBlimps') {
    if (effect.op === 'set') attack[stat] = effect.value === true;
    return;
  }
  if (typeof effect.value !== 'number') return;
  if (effect.op === 'set') attack[stat] = effect.value;
  else if (effect.op === 'add') attack[stat] = attack[stat] + effect.value;
  else attack[stat] = attack[stat] * effect.value;
}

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
