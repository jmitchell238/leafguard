import { backpackSlots, hudLayout, type HudSlot } from '../../src/render/ui/layout';
import { viewFor } from '../../src/render/view/viewport';
import { expect, test } from 'vitest';
import {
  BACK_BOX,
  MOVE_BOX,
  PANEL_HEADER,
  PAUSE_BOX,
  PLAY_BOX,
  ROUND_BOX,
  SELL_BOX,
  TARGET_BOX,
  interactiveBoxes,
  shopCardBox,
  upgradeBox,
} from '../../src/render/ui/layout';

test('every tappable HUD control is at least 110 by 110', () => {
  for (const box of interactiveBoxes()) {
    expect(box.w).toBeGreaterThanOrEqual(110);
    expect(box.h).toBeGreaterThanOrEqual(110);
  }
});

test('the selected friend panel stacks Back above Play without overlap', () => {
  const rows = [BACK_BOX, PANEL_HEADER, TARGET_BOX, upgradeBox(0), upgradeBox(1), upgradeBox(2), SELL_BOX];
  for (let i = 0; i < rows.length - 1; i++) {
    const here = rows[i]!;
    const next = rows[i + 1]!;
    expect(here.y + here.h).toBeLessThanOrEqual(next.y);
    expect(here.x).toBeGreaterThanOrEqual(1360);
  }
  expect(BACK_BOX.y).toBeGreaterThanOrEqual(PAUSE_BOX.y + PAUSE_BOX.h);
  expect(SELL_BOX.y + SELL_BOX.h).toBeLessThanOrEqual(PLAY_BOX.y);
});

test('Back and Move share a row inside the strip and do not overlap', () => {
  expect(BACK_BOX.x + BACK_BOX.w).toBeLessThanOrEqual(MOVE_BOX.x);
  expect(MOVE_BOX.x + MOVE_BOX.w).toBeLessThanOrEqual(1600);
  expect(MOVE_BOX.y).toBe(BACK_BOX.y);
});

test('shop cards sit in the right strip and do not overlap each other', () => {
  const cards = [0, 1, 2, 3, 4].map(shopCardBox);
  for (const card of cards) {
    expect(card.x).toBeGreaterThanOrEqual(1360);
    expect(card.x + card.w).toBeLessThanOrEqual(1600);
  }
  for (let i = 0; i < cards.length - 1; i++) {
    const here = cards[i]!;
    const next = cards[i + 1]!;
    expect(here.y + here.h).toBeLessThanOrEqual(next.y);
  }
});

test('the round tag sits left of the pause button and inside the shop strip', () => {
  expect(ROUND_BOX.x).toBeGreaterThanOrEqual(1360 - 8);
  expect(ROUND_BOX.x + ROUND_BOX.w).toBeLessThanOrEqual(PAUSE_BOX.x);
});

const slots = (l: ReturnType<typeof hudLayout>): HudSlot[] => [
  l.round, l.pause, l.play, l.back, l.move, l.header, l.target, l.sell, ...l.cards, ...l.upgrades,
];
const apart = (a: HudSlot, b: HudSlot): boolean =>
  a.x + a.w <= b.x + 0.5 || b.x + b.w <= a.x + 0.5 || a.y + a.h <= b.y + 0.5 || b.y + b.h <= a.y + 0.5;

test('on a 4:3 screen the layout is exactly the original boxes', () => {
  const l = hudLayout(viewFor(1600, 1200), 1);
  expect(l.columns).toBe(1);
  expect(l.round).toMatchObject(ROUND_BOX);
  expect(l.pause).toMatchObject(PAUSE_BOX);
  expect(l.play).toMatchObject(PLAY_BOX);
  expect(l.back).toMatchObject(BACK_BOX);
  expect(l.move).toMatchObject(MOVE_BOX);
  expect(l.cards[3]).toMatchObject(shopCardBox(3));
  expect(l.upgrades[2]).toMatchObject(upgradeBox(2));
  expect(l.frame).toMatchObject({ x: 1346, y: -60, w: 300, h: 1320 });
  expect(l.left).toEqual({ x: 0, y: 0, s: 1 });
});

test('on a wide screen the strip hugs the right edge by the same offsets', () => {
  const view = viewFor(2133, 1200);
  const l = hudLayout(view, 1);
  const dx = view.right - 1600;
  expect(l.pause.x).toBeCloseTo(PAUSE_BOX.x + dx, 6);
  expect(l.cards[0]!.x).toBeCloseTo(shopCardBox(0).x + dx, 6);
  expect(l.left.x).toBeCloseTo(view.left, 6);
  expect(l.stripLeft).toBeGreaterThan(1360);
});

test('on a tall screen the strip stays at the top and Play at the bottom', () => {
  const view = viewFor(1600, 1500);
  const l = hudLayout(view, 1);
  expect(l.pause.y).toBe(view.top);
  expect(l.play.y + l.play.h).toBeCloseTo(view.bottom - 15, 6);
});

test('a phone gets two columns of bigger buttons that fit and do not overlap', () => {
  for (const [gw, u] of [[2597, 1.23], [2597, 1.8], [2400, 1.5], [2133, 1.4]] as const) {
    const view = viewFor(gw, 1200);
    const l = hudLayout(view, u);
    if (l.columns === 1) continue;
    expect(l.s).toBeGreaterThan(1);
    expect(l.stripLeft).toBeGreaterThan(1360);
    const all = slots(l);
    for (const a of all) {
      expect(a.x).toBeGreaterThanOrEqual(l.stripLeft - 1);
      expect(a.x + a.w).toBeLessThanOrEqual(view.right + 1);
      expect(a.y).toBeGreaterThanOrEqual(view.top);
      expect(a.y + a.h).toBeLessThanOrEqual(view.bottom);
      expect(a.w).toBeGreaterThanOrEqual(110);
      expect(a.h).toBeGreaterThanOrEqual(110);
    }
    // Shop cards and the friend panel share the strip, so they are checked as two sets, each against Play and the top row.
    const shop = [...l.cards, l.pause, l.round, l.play];
    const panel = [l.back, l.move, l.header, l.target, l.sell, ...l.upgrades, l.pause, l.round, l.play];
    for (const set of [shop, panel]) {
      for (let i = 0; i < set.length; i++) for (let j = i + 1; j < set.length; j++) expect(apart(set[i]!, set[j]!)).toBe(true);
    }
  }
});

test('a window too narrow for two columns falls back to one column at the normal size', () => {
  const l = hudLayout(viewFor(1700, 1200), 1.5);
  expect(l.columns).toBe(1);
  expect(l.s).toBe(1);
  expect(l.left.s).toBe(1);
});

test('the backpack and power-up row are at least 110 wide, in the bottom-left, and clear of the shop strip', () => {
  for (const [w, h, u] of [[1600, 1200, 1], [2600, 1200, 1.8], [2100, 1200, 1.2]] as const) {
    const view = viewFor(w, h);
    const lay = hudLayout(view, u);
    const slots = [lay.backpack, ...lay.powerups];
    for (const slot of slots) {
      expect(slot.w).toBeGreaterThanOrEqual(110 * u - 1e-6);
      expect(slot.h).toBeGreaterThanOrEqual(110 * u - 1e-6);
      expect(slot.x).toBeGreaterThanOrEqual(view.left);
      expect(slot.y + slot.h).toBeLessThanOrEqual(view.bottom);
    }
    for (let i = 0; i < slots.length - 1; i++) expect(slots[i]!.x + slots[i]!.w).toBeLessThanOrEqual(slots[i + 1]!.x);
    const last = lay.powerups[lay.powerups.length - 1]!;
    expect(last.x + last.w).toBeLessThanOrEqual(lay.stripLeft);
    expect(lay.powerups).toHaveLength(5);
    expect(backpackSlots(view, u).backpack).toEqual(lay.backpack);
  }
});
