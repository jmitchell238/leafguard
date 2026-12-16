import { TREEHOUSE_SPAN, backdropFor } from '../../src/render/ui/backdrop';
import { expect, test } from 'vitest';
import { contextFor, isPortrait, overlayZoom, uiScaleFor, viewFor, zoomedView } from '../../src/render/view/viewport';

test('a 4:3 screen shows exactly the safe area', () => {
  expect(viewFor(1600, 1200)).toEqual({ left: 0, top: 0, right: 1600, bottom: 1200, width: 1600, height: 1200 });
});

test('wide screens grow sideways around the safe area', () => {
  const wide = viewFor(2133.33, 1200);
  expect(wide.top).toBe(0);
  expect(wide.bottom).toBe(1200);
  expect(wide.left).toBeCloseTo(-266.67, 1);
  expect(wide.right).toBeCloseTo(1866.67, 1);
  const ultra = viewFor(2800, 1200);
  expect(ultra.left).toBe(-600);
  expect(ultra.right).toBe(2200);
});

test('16:10 screens are a little wider than 4:3', () => {
  const view = viewFor(1920, 1200);
  expect(view.left).toBe(-160);
  expect(view.right).toBe(1760);
});

test('narrow screens grow up and down', () => {
  const tall = viewFor(1600, 1600);
  expect(tall.top).toBe(-200);
  expect(tall.bottom).toBe(1400);
  expect(tall.left).toBe(0);
});

test('screens past the supported shapes are held at the largest view', () => {
  expect(viewFor(5000, 1200).width).toBe(2800);
  expect(viewFor(1600, 3000).height).toBe(1600);
});

test('the view is always centered on the middle of the safe area', () => {
  for (const [w, h] of [[1600, 1200], [2133, 1200], [1920, 1200], [2597, 1200], [1600, 1500]] as const) {
    const v = viewFor(w, h);
    expect((v.left + v.right) / 2).toBeCloseTo(800, 6);
    expect((v.top + v.bottom) / 2).toBeCloseTo(600, 6);
  }
});

test('the UI scale is 1 on iPads and desktops and grows on phones', () => {
  expect(uiScaleFor(1180 / 1600)).toBe(1);
  expect(uiScaleFor(1080 / 1200)).toBe(1);
  expect(uiScaleFor(0.4)).toBe(1);
  expect(uiScaleFor(390 / 1200)).toBeCloseTo(44 / (110 * 0.325), 5);
  expect(uiScaleFor(0.05)).toBe(1.8);
  expect(uiScaleFor(0)).toBe(1);
});

test('a phone gets a bigger UI, an iPad does not', () => {
  expect(contextFor(1600, 1200, 1180).uiScale).toBe(1);
  expect(contextFor(2597, 1200, 844).uiScale).toBeGreaterThan(1.2);
  expect(contextFor(2597, 1200, 844).view.left).toBeCloseTo(-498.5, 0);
});

test('portrait is taller than wide', () => {
  expect(isPortrait(1600, 3462)).toBe(true);
  expect(isPortrait(1600, 1200)).toBe(false);
  expect(isPortrait(1600, 1600)).toBe(false);
});

test('overlays grow with the UI scale but never past the screen', () => {
  const phone = contextFor(2597, 1200, 844);
  expect(overlayZoom(phone, 820)).toBeCloseTo(phone.uiScale, 5);
  expect(overlayZoom(phone, 1160)).toBeCloseTo(1200 / 1160, 5);
  expect(overlayZoom(contextFor(1600, 1200, 1180), 820)).toBe(1);
  const view = zoomedView(viewFor(2597, 1200), 1.25);
  expect(view.height).toBeCloseTo(960, 6);
  expect((view.left + view.right) / 2).toBeCloseTo(800, 6);
});



test('the title painting covers every supported screen and keeps the treehouse in the safe area', () => {
  for (const [w, h] of [[1600, 1200], [2133, 1200], [1920, 1200], [2800, 1200], [1600, 1600]] as const) {
    const view = viewFor(w, h);
    const back = backdropFor(view);
    expect(back.left).toBeLessThanOrEqual(view.left);
    expect(back.left + 2800).toBeGreaterThanOrEqual(view.right);
    expect(back.left + TREEHOUSE_SPAN.left * 2800).toBeLessThan(500);
    expect(back.treehouseRight).toBeLessThan(1300);
    expect(back.signX).toBeGreaterThan(back.treehouseRight);
    expect(back.signScale).toBeGreaterThanOrEqual(0.7);
  }
});
