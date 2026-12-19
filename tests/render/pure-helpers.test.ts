import { expect, test } from 'vitest';
import { loadGameData } from '../../src/data/load';
import { gloopFrame } from '../../src/render/art';
import * as art from '../../src/render/art';
import { backdropFor, TREEHOUSE_SPAN, WIDE_SCALE, WIDE_PX } from '../../src/render/ui/backdrop';
import { HELP_SPOT, helpNext, helpStartStep, type HelpEvent, type HelpStep } from '../../src/render/ui/helpSteps';
import { GLYPHS, glyphKey, powerupKey, SEED_KEY, targetModePart, upgradeIconKind, upgradeIconParts } from '../../src/render/ui/icons';
import type { UpgradeIconKind } from '../../src/render/ui/icons';
import { burstDirections, PULSE_BALLS, PULSE_SECONDS, pulseBallCount, pulseProgress, throwSquash } from '../../src/render/view/pulseFx';
import { centerGroup, centerOf, insetRect, opticalY, stackTops } from '../../src/render/ui/place';
import { towerAtPoint } from '../../src/render/ui/towerHit';
import { NEXT_SIZE, victoryButtons } from '../../src/render/ui/victoryLayout';
import { viewFor, SAFE_WIDTH, SAFE_HEIGHT, MAX_VIEW_WIDTH, MAX_VIEW_HEIGHT, uiScaleFor, MAX_UI_SCALE, contextFor, zoomedView, overlayZoom } from '../../src/render/view/viewport';
import { HOLD_SELL_SECONDS, holdAdvance, holdIdle, holdProgress, holdRelease, holdStart, QUICK_TAP_SECONDS } from '../../src/render/ui/holdSell';
import { blockVisible, clampScroll, maxScroll } from '../../src/about/scroll';
import { startRun, goTitle, releasePlayInput } from '../../src/render/flow';

// ---- help hand ----
test('help starts on the card step only for a fresh round 1 before the first win', () => {
  expect(helpStartStep(false, 1)).toBe('card');
  expect(helpStartStep(true, 1)).toBe('done');
  expect(helpStartStep(false, 2)).toBe('done');
  expect(HELP_SPOT.x).toBeGreaterThan(0);
});

test('help steps: every step and event, and done is forever', () => {
  const events: HelpEvent[] = ['selectCard', 'clearPick', 'placed', 'roundStarted', 'skip', 'win'];
  const table: Record<HelpStep, Record<HelpEvent, HelpStep>> = {
    card: { selectCard: 'spot', clearPick: 'card', placed: 'play', roundStarted: 'card', skip: 'done', win: 'done' },
    spot: { selectCard: 'spot', clearPick: 'card', placed: 'play', roundStarted: 'spot', skip: 'done', win: 'done' },
    play: { selectCard: 'play', clearPick: 'play', placed: 'play', roundStarted: 'done', skip: 'done', win: 'done' },
    done: { selectCard: 'done', clearPick: 'done', placed: 'done', roundStarted: 'done', skip: 'done', win: 'done' },
  };
  for (const step of Object.keys(table) as HelpStep[]) {
    for (const event of events) expect(helpNext(step, event), `${step} + ${event}`).toBe(table[step][event]);
  }
});

// ---- backdrop ----
test('backdrop: the treehouse stays on the safe area and the signs shrink on a narrow screen', () => {
  const four3 = backdropFor(viewFor(1600, 1200));
  const wide = backdropFor(viewFor(2800, 1200));
  expect(four3.left).toBeLessThanOrEqual(0);
  expect(four3.treehouseRight).toBeCloseTo(four3.left + TREEHOUSE_SPAN.right * WIDE_PX.w * WIDE_SCALE);
  expect(wide.room).toBeGreaterThan(four3.room);
  expect(four3.signScale).toBeGreaterThanOrEqual(0.7);
  expect(wide.signScale).toBeLessThanOrEqual(1.1);
  expect(four3.signX).toBeCloseTo(four3.treehouseRight + four3.room / 2);
  expect(backdropFor(viewFor(1600, 1200)).left).toBeLessThanOrEqual(viewFor(1600, 1200).left);
});

// ---- icons ----
test('icon kind rules: first matching rule wins', () => {
  const k = (...effects: { stat: string; value: unknown }[]): UpgradeIconKind => upgradeIconKind(effects as never);
  expect(k({ stat: 'count', value: 2 }, { stat: 'range', value: 10 })).toBe('more');
  expect(k({ stat: 'seesSneaky', value: true })).toBe('eye');
  expect(k({ stat: 'seesSneaky', value: false })).toBe('power');
  expect(k({ stat: 'slowFactor', value: 0.5 })).toBe('slow');
  expect(k({ stat: 'slowDuration', value: 1 })).toBe('slow');
  expect(k({ stat: 'slowsBlimps', value: true })).toBe('slow');
  expect(k({ stat: 'splashRadius', value: 5 })).toBe('burst');
  expect(k({ stat: 'range', value: 5 }, { stat: 'damage', value: 1 })).toBe('range');
  expect(k({ stat: 'rate', value: 5 })).toBe('fast');
  expect(k({ stat: 'pierce', value: 1 })).toBe('pierce');
  expect(k({ stat: 'pierce', value: 1 }, { stat: 'damage', value: 1 })).toBe('power');
  expect(k({ stat: 'damage', value: 1 })).toBe('power');
  expect(k()).toBe('power');
});

test('every icon kind has parts for every friend shot, all with a size and a key', () => {
  const kinds: UpgradeIconKind[] = ['power', 'pierce', 'fast', 'range', 'more', 'burst', 'slow', 'eye', 'star'];
  const shots = new Set(loadGameData().towers.map((t) => t.baseAttack.projectile as string));
  for (const kind of kinds) {
    for (const shot of shots) {
      const parts = upgradeIconParts(kind, shot);
      expect(parts.length).toBeGreaterThan(0);
      for (const part of parts) {
        expect(part.key).toMatch(/\S/);
        expect(part.size).toBeGreaterThan(0);
        expect(Math.abs(part.x)).toBeLessThan(1);
      }
    }
  }
  expect(upgradeIconParts('pierce', 'acorn')).toHaveLength(3);
  expect(upgradeIconParts('more', 'acorn')).toHaveLength(3);
  // an unknown shot still gets a size, and slowing falls back to honey
  expect(upgradeIconParts('power', 'mystery')[0]!.size).toBeGreaterThan(0);
  expect(upgradeIconParts('slow', 'acorn')[0]!.key).toContain('honey');
  expect(upgradeIconParts('slow', 'chill_ring')[0]!.key).toContain('chill_ring');
});

test('glyph, power-up and target picture keys', () => {
  expect(glyphKey('acorn')).toBe('ui/icon_acorn');
  expect(SEED_KEY).toBe(glyphKey('acorn'));
  expect(powerupKey('gift')).toBe('ui/powerup_gift');
  expect(new Set(GLYPHS).size).toBe(GLYPHS.length);
  expect(targetModePart('first').key).toBe(glyphKey('arrowRight'));
  expect(targetModePart('last').key).toBe(glyphKey('arrowLeft'));
  expect(targetModePart('close').key).toBe(glyphKey('target'));
  expect(targetModePart('strong').key).toBe(gloopFrame('clay', 'idle', 0));
});

// ---- art keys ----
test('art frame names are padded and prefixed', () => {
  expect(art.friendFrame('bear', 'a', 'idle', 3)).toBe('friend/bear/a/idle_03');
  expect(art.gloopFrame('berry', 'idle', 12)).toBe('gloop/berry/idle_12');
  expect(art.bossFrame('x')).toBe('boss/x');
  expect(art.gloopModFrame('helmet')).toBe('gloop/mod/helmet');
  expect(art.projectileFrame('acorn', 0)).toBe('fx/proj_acorn_00');
  expect(art.confettiFrame(7)).toBe('fx/confetti_07');
  expect(art.mapFrame('k')).toBe('k');
  expect(art.sceneryFrame('tree')).toBe('scenery/tree');
  expect(art.gloopBodyPx('jelly_blimp')).toBeGreaterThan(art.gloopBodyPx('berry'));
  expect(art.bossPicture({ exists: () => true }, 'jelly_blimp')).toBe('boss/jelly_blimp');
  expect(art.bossPicture({ exists: () => false }, 'jelly_blimp')).toBe(gloopFrame('berry', 'idle', 0));
});

// ---- pulse fx ----
test('pulse: ball counts, directions, progress and squash', () => {
  expect(pulseBallCount(0)).toBe(0);
  expect(pulseBallCount(-5)).toBe(0);
  expect(pulseBallCount(Number.NaN)).toBe(0);
  expect(pulseBallCount(100)).toBe(PULSE_BALLS);
  expect(pulseBallCount(500)).toBe(PULSE_BALLS);
  expect(pulseBallCount(1)).toBe(3);
  const dirs = burstDirections(4);
  expect(dirs).toHaveLength(4);
  for (const d of dirs) expect(Math.hypot(d.x, d.y)).toBeCloseTo(1);
  expect(dirs[0]).toEqual({ x: 1, y: 0 });
  expect(burstDirections(2, Math.PI)[0]!.x).toBeCloseTo(-1);
  expect(burstDirections(0)).toEqual([]);
  expect(pulseProgress(5, 5)).toBe(0);
  expect(pulseProgress(5 + PULSE_SECONDS / 2, 5)).toBeCloseTo(0.5);
  expect(pulseProgress(99, 5)).toBe(1);
  expect(pulseProgress(1, 5)).toBe(0);
  expect(throwSquash(0)).toEqual([1, 1]);
  expect(throwSquash(1)).toEqual([1, 1]);
  for (let p = 0.05; p < 1; p += 0.05) {
    const [sx, sy] = throwSquash(p);
    expect(sx).toBeGreaterThanOrEqual(0.8);
    expect(sx).toBeLessThanOrEqual(1.2);
    expect(sx + sy).toBeCloseTo(2);
  }
});

// ---- place ----
test('place helpers on odd inputs', () => {
  expect(centerGroup([], 10, 100)).toEqual([]);
  expect(centerGroup([50], 10, 100)).toEqual([75]);
  expect(stackTops(0, 100, [], 10)).toEqual([]);
  expect(stackTops(10, 100, [100], 40)).toEqual([10]);
  expect(insetRect(100, 80, { l: 10, t: 5, r: 20, b: 15 })).toEqual({ x: 10, y: 5, w: 70, h: 60 });
  expect(centerOf({ x: 10, y: 20, w: 100, h: 40 })).toEqual({ x: 60, y: 40 });
  expect(opticalY(100)).toBeCloseTo(6);
});

// ---- tap hit-box ----
test('tower hit box: tall, 120 wide, nearest friend wins', () => {
  const towers = [
    { uid: 1, x: 500, y: 500 },
    { uid: 2, x: 540, y: 500 },
  ];
  expect(towerAtPoint([], 1, 1)).toBeUndefined();
  expect(towerAtPoint(towers, 500, 500)?.uid).toBe(1);
  expect(towerAtPoint(towers, 530, 500)?.uid).toBe(2);
  // head to feet: 75 above, 70 below
  expect(towerAtPoint(towers, 500, 425)?.uid).toBe(1);
  expect(towerAtPoint(towers, 500, 424)).toBeUndefined();
  expect(towerAtPoint(towers, 500, 570)?.uid).toBe(1);
  expect(towerAtPoint(towers, 500, 571)).toBeUndefined();
  // 60 either side counts, 61 does not
  expect(towerAtPoint([towers[0]!], 560, 500)?.uid).toBe(1);
  expect(towerAtPoint([towers[0]!], 440, 500)?.uid).toBe(1);
  expect(towerAtPoint([towers[0]!], 561, 500)).toBeUndefined();
  expect(towerAtPoint([towers[0]!], 439, 500)).toBeUndefined();
});

// ---- victory buttons ----
test('win screen: Next is big and first choice; the last map has an even Home and Again pair', () => {
  const withNext = victoryButtons(true);
  expect(withNext.map((b) => b.id)).toEqual(['home', 'next', 'again']);
  const next = withNext.find((b) => b.id === 'next')!;
  expect(next).toMatchObject({ dx: 0, diameter: NEXT_SIZE, align: 'row' });
  for (const small of withNext.filter((b) => b.id !== 'next')) {
    expect(small.diameter).toBeLessThan(next.diameter);
    expect(small.align).toBe('bottom');
  }
  expect(withNext[0]!.dx).toBe(-withNext[2]!.dx);

  const last = victoryButtons(false);
  expect(last.map((b) => b.id)).toEqual(['home', 'again']);
  expect(last.some((b) => b.id === 'next')).toBe(false);
  expect(last[0]!.dx).toBe(-last[1]!.dx);
  expect(last[0]!.diameter).toBe(last[1]!.diameter);
  expect(last[0]!.diameter).toBeGreaterThan(withNext[0]!.diameter);
});

// ---- viewport ----
test('viewport limits, ui scale and zoom', () => {
  const small = viewFor(100, 100);
  expect([small.width, small.height]).toEqual([SAFE_WIDTH, SAFE_HEIGHT]);
  const huge = viewFor(9000, 9000);
  expect([huge.width, huge.height]).toEqual([MAX_VIEW_WIDTH, MAX_VIEW_HEIGHT]);
  expect(huge.left + huge.right).toBe(SAFE_WIDTH);
  expect(uiScaleFor(0)).toBe(1);
  expect(uiScaleFor(Number.NaN)).toBe(1);
  expect(uiScaleFor(1)).toBe(1);
  expect(uiScaleFor(0.1)).toBe(MAX_UI_SCALE);
  expect(uiScaleFor(0.3)).toBeCloseTo(44 / (110 * 0.3));
  const ctx = contextFor(0, 100, 500);
  expect(ctx.cssPerUnit).toBe(1);
  expect(contextFor(800, 1200, 400).portrait).toBe(true);
  expect(contextFor(1600, 1200, 800).cssPerUnit).toBe(0.5);
  const view = viewFor(1600, 1200);
  const zoomed = zoomedView(view, 2);
  expect(zoomed.width).toBe(800);
  expect(zoomed.left + zoomed.right).toBe(SAFE_WIDTH);
  expect(overlayZoom({ ...contextFor(1600, 1200, 800), uiScale: 1.5 }, 900)).toBeCloseTo(1.333, 2);
  expect(overlayZoom({ ...contextFor(1600, 1200, 800), uiScale: 1.2 }, 900)).toBe(1.2);
  expect(overlayZoom({ ...contextFor(1600, 1200, 800), uiScale: 1 }, 9000)).toBe(1);
});

// ---- hold to sell ----
test('hold to sell: ticks, finishes once, quick tap is a tap', () => {
  let s = holdStart();
  expect(holdProgress(s)).toBe(0);
  let r = holdAdvance(s, HOLD_SELL_SECONDS / 2);
  expect(r.done).toBe(false);
  expect(holdProgress(r.state)).toBeCloseTo(0.5);
  r = holdAdvance(r.state, HOLD_SELL_SECONDS);
  expect(r.done).toBe(true);
  // finishing ends the hold, so the ring empties and it can never finish twice
  expect(r.state).toEqual(holdIdle());
  expect(holdAdvance(r.state, 5).done).toBe(false);
  expect(holdProgress({ holding: true, held: 5 })).toBe(1);
  expect(holdAdvance(holdStart(), -3).state.held).toBe(0);
  // an idle hold never finishes or moves
  s = holdIdle();
  expect(holdAdvance(s, 99).done).toBe(false);
  expect(holdProgress(s)).toBe(0);
  expect(holdAdvance(holdStart(), 1, 2).done).toBe(false);
  expect(holdRelease(holdAdvance(holdStart(), QUICK_TAP_SECONDS / 2).state).quick).toBe(true);
  expect(holdRelease(holdAdvance(holdStart(), QUICK_TAP_SECONDS * 2).state).quick).toBe(false);
  expect(holdRelease(holdIdle()).state).toEqual(holdIdle());
});

// ---- about scroll ----
test('scroll maths clamps to the content and shows only whole blocks', () => {
  expect(maxScroll(500, 800)).toBe(0);
  expect(maxScroll(1500, 800)).toBe(700);
  expect(clampScroll(-50, 1500, 800)).toBe(0);
  expect(clampScroll(900, 1500, 800)).toBe(700);
  expect(clampScroll(300, 1500, 800)).toBe(300);
  expect(blockVisible(100, 50, 0, 800)).toBe(true);
  expect(blockVisible(100, 50, 120, 800)).toBe(false);
  expect(blockVisible(760, 50, 0, 800)).toBe(false);
  expect(blockVisible(750, 50, 0, 800)).toBe(true);
});

// ---- scene flow (a tiny fake scene, no Phaser) ----
test('startRun stores the run, closes the overlays and starts the game; goTitle goes home', () => {
  const stopped: string[] = [];
  const started: string[] = [];
  const registry = new Map<string, unknown>();
  const scene = {
    registry: { set: (k: string, v: unknown) => void registry.set(k, v) },
    scene: { stop: (k: string) => void stopped.push(k), start: (k: string) => void started.push(k) },
  };
  const run = { mapId: 'meadow', difficultyId: 'easy' as const, autosave: null };
  startRun(scene as never, run);
  expect(registry.get('run')).toBe(run);
  expect(stopped).toEqual(['Settings', 'Pause', 'Victory', 'Defeat', 'Hud']);
  expect(started).toEqual(['Game']);
  stopped.length = 0;
  started.length = 0;
  goTitle(scene as never);
  expect(stopped).toEqual(['Settings', 'Pause', 'Victory', 'Defeat', 'Hud', 'Game']);
  expect(started).toEqual(['Title']);
});

test('releasePlayInput re-enables Hud and Title input only when no overlay is open', () => {
  function make(active: string[]) {
    const objs: Record<string, { input: { enabled: boolean } }> = { Hud: { input: { enabled: false } }, Title: { input: { enabled: false } } };
    return {
      objs,
      scene: { scene: { isActive: (k: string) => active.includes(k), get: (k: string) => objs[k] } },
    };
  }
  const open = make(['Hud', 'Pause']);
  releasePlayInput(open.scene as never);
  expect(open.objs.Hud!.input.enabled).toBe(false);
  const free = make(['Hud']);
  releasePlayInput(free.scene as never);
  expect(free.objs.Hud!.input.enabled).toBe(true);
  expect(free.objs.Title!.input.enabled).toBe(false);
});
