import { expect, test } from 'vitest';
import {
  BACK_BOX,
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
