import { expect, test } from 'vitest';
import { cellCenters, centerGroup, centerOf, insetRect, stackTops } from '../../src/render/ui/place';

test('centerGroup centers a row of items with gaps on the given point', () => {
  const lefts = centerGroup([40, 60], 10, 200);
  expect(lefts).toEqual([145, 195]);
  const last = lefts[1]! + 60;
  expect((lefts[0]! + last) / 2).toBe(200);
});

test('cellCenters gives equal cells that fill the span', () => {
  expect(cellCenters(3, 100, 300)).toEqual([150, 250, 350]);
  expect(cellCenters(2, 0, 100)).toEqual([25, 75]);
});

test('stackTops leaves equal space above and below', () => {
  const tops = stackTops(100, 500, [100, 200], 20);
  expect(tops).toEqual([190, 310]);
  expect(tops[0]! - 100).toBe(100 + 500 - (tops[1]! + 200));
});

test('insetRect and centerOf find the middle of the usable part of a panel', () => {
  const rect = insetRect(200, 100, { l: 10, t: 20, r: 30, b: 0 });
  expect(rect).toEqual({ x: 10, y: 20, w: 160, h: 80 });
  expect(centerOf(rect)).toEqual({ x: 90, y: 60 });
});
