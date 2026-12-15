import { expect, test } from 'vitest';
import { interactiveBoxes, shopCardBox } from '../../src/render/ui/layout';

test('every tappable HUD control is at least 110 by 110', () => {
  for (const box of interactiveBoxes()) {
    expect(box.w).toBeGreaterThanOrEqual(110);
    expect(box.h).toBeGreaterThanOrEqual(110);
  }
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
