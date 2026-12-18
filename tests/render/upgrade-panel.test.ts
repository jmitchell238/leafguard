import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { sellRefund } from '../../src/sim/stats';
import { nextTarget, upgradeFace, upgradeIconFor } from '../../src/render/ui/UpgradePanel';
import { upgradeIconKind, upgradeIconParts } from '../../src/render/ui/icons';

const squirrel = loadGameData().towers[0]!;
const easy = 0.5; // upgradeMult

test('three buys on one path fill the dots and then show MAX', () => {
  const none = upgradeFace([0, 0, 0], 0, squirrel.upgrades, easy, 5000);
  const one = upgradeFace([1, 0, 0], 0, squirrel.upgrades, easy, 5000);
  const two = upgradeFace([2, 0, 0], 0, squirrel.upgrades, easy, 5000);
  const three = upgradeFace([3, 0, 0], 0, squirrel.upgrades, easy, 5000);
  expect(none.filled).toBe(0);
  expect(none.title).toBe('Sharp Acorns');
  expect(none.price).toBe(70);
  expect(one.filled).toBe(1);
  expect(one.title).toBe('Razor Acorns');
  expect(one.price).toBe(110);
  expect(two.filled).toBe(2);
  expect(two.title).toBe('Spiky Acorns');
  expect(three.maxed).toBe(true);
  expect(three.title).toBe('MAX');
  expect(three.filled).toBe(3);
  expect(three.buyable).toBe(false);
});

test('a tier-3 path does not lock any other path', () => {
  const maxed = upgradeFace([3, 2, 0], 0, squirrel.upgrades, easy, 5000);
  const second = upgradeFace([3, 2, 0], 1, squirrel.upgrades, easy, 5000);
  const third = upgradeFace([3, 2, 0], 2, squirrel.upgrades, easy, 5000);
  expect(maxed.maxed).toBe(true);
  expect(second.maxed).toBe(false);
  expect(second.locked).toBe(false);
  expect(second.buyable).toBe(true);
  expect(third.locked).toBe(false);
  expect(third.buyable).toBe(true);
  expect(upgradeFace([3, 3, 3], 1, squirrel.upgrades, easy, 5000).maxed).toBe(true);
});

test('a poor upgrade is shown and cannot be bought', () => {
  const face = upgradeFace([0, 0, 0], 0, squirrel.upgrades, easy, 0);
  expect(face.price).toBe(70);
  expect(face.buyable).toBe(false);
  expect(face.locked).toBe(false);
});

test('the sell button shows the same refund the sim pays', () => {
  expect(sellRefund(290, 0.75)).toBe(217);
  expect(sellRefund(340, 0.75)).toBe(255);
  expect(sellRefund(290, 1)).toBe(290);
  expect(sellRefund(290, 0.5)).toBe(145);
});

test('targeting cycles and wraps', () => {
  expect(nextTarget('first')).toBe('last');
  expect(nextTarget('last')).toBe('close');
  expect(nextTarget('close')).toBe('strong');
  expect(nextTarget('strong')).toBe('first');
});

test('every upgrade of every friend gets a picture, and maxed paths get a star', () => {
  for (const tower of loadGameData().towers) {
    for (const upgrade of tower.upgrades) {
      expect(upgradeIconKind(upgrade.effects)).toBeTypeOf('string');
    }
    expect(upgradeIconFor([3, 0, 0], 0, tower.upgrades)).toBe('star');
  }
});

test('icons follow the effect', () => {
  const find = (id: string) => loadGameData().towers.flatMap((t) => t.upgrades).find((u) => u.id === id)!;
  expect(upgradeIconKind(find('acorn_squirrel_a1').effects)).toBe('pierce');
  expect(upgradeIconKind(find('acorn_squirrel_b1').effects)).toBe('fast');
  expect(upgradeIconKind(find('acorn_squirrel_b3').effects)).toBe('more');
  expect(upgradeIconKind(find('acorn_squirrel_c1').effects)).toBe('range');
  expect(upgradeIconKind(find('acorn_squirrel_c2').effects)).toBe('eye');
  expect(upgradeIconKind(find('thunderclap_bear_a1').effects)).toBe('burst');
  expect(upgradeIconKind(find('honey_bee_a1').effects)).toBe('slow');
});

test('upgrade icon parts use the friend shot and Kenney glyphs', () => {
  expect(upgradeIconParts('power', 'quill')).toHaveLength(1);
  expect(upgradeIconParts('power', 'quill')[0]!.key).toBe('fx/proj_quill_00');
  expect(upgradeIconParts('more', 'acorn')).toHaveLength(3);
  expect(upgradeIconParts('slow', 'acorn')[0]!.key).toBe('fx/proj_honey_00');
  expect(upgradeIconParts('slow', 'chill_ring')[0]!.key).toBe('fx/proj_chill_ring_00');
  expect(upgradeIconParts('fast', 'acorn')[0]!.key).toBe('ui/icon_fastForward');
  expect(upgradeIconParts('star', 'acorn')[0]!.key).toBe('ui/star_on');
});

test('every upgrade and friend has a short kid phrase', () => {
  for (const tower of loadGameData().towers) {
    expect(tower.say.length).toBeGreaterThan(0);
    for (const upgrade of tower.upgrades) {
      expect(upgrade.say.length).toBeGreaterThan(2);
      expect(upgrade.say.length).toBeLessThanOrEqual(24);
    }
  }
});

test('pure damage-less pierce shows the pierce picture; pierce plus damage stays power', () => {
  expect(upgradeIconKind([{ stat: 'pierce', value: 2 }])).toBe('pierce');
  expect(upgradeIconKind([{ stat: 'pierce', value: 2 }, { stat: 'damage', value: 1 }])).toBe('power');
  expect(upgradeIconParts('pierce', 'acorn')).toHaveLength(3);
});
