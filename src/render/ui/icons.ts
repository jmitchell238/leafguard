import type Phaser from 'phaser';
import type { TargetMode, UpgradeDef } from '../../data/schema';

/** Pictures for the three upgrade paths. Chosen by what the upgrade changes. */
export type UpgradeIconKind = 'power' | 'fast' | 'range' | 'more' | 'burst' | 'slow' | 'eye' | 'star';

type Gfx = Phaser.GameObjects.Graphics;

/**
 * Which picture an upgrade gets. Order matters: the first rule that matches wins,
 * so a mixed upgrade (for example range + damage) shows its headline effect.
 */
export function upgradeIconKind(effects: readonly Pick<UpgradeDef['effects'][number], 'stat' | 'value'>[]): UpgradeIconKind {
  const has = (stat: string): boolean => effects.some((effect) => effect.stat === stat);
  if (has('count')) return 'more';
  if (effects.some((effect) => effect.stat === 'seesSneaky' && effect.value === true)) return 'eye';
  if (has('slowFactor') || has('slowDuration') || has('slowsBlimps')) return 'slow';
  if (has('splashRadius')) return 'burst';
  if (has('range')) return 'range';
  if (has('rate')) return 'fast';
  return 'power';
}

const GOLD = 0xf4c430;
const GREEN = 0x2e7d32;
const BROWN = 0x8d6e63;
const DARK_BROWN = 0x6d4c41;

/** The same seed the top counter uses (HudScene draws it the same way), at (x, y). */
export function drawSeedIcon(g: Gfx, x: number, y: number, scale = 1): void {
  g.fillStyle(BROWN, 1);
  g.fillEllipse(x, y, 44 * scale, 36 * scale);
  g.fillStyle(DARK_BROWN, 1);
  g.fillEllipse(x, y - 12 * scale, 28 * scale, 16 * scale);
}

function star(g: Gfx, cx: number, cy: number, outer: number, inner: number): void {
  const points: { x: number; y: number }[] = [];
  for (let n = 0; n < 10; n++) {
    const r = n % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (n * Math.PI) / 5;
    points.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
  }
  for (let n = 0; n < 10; n++) {
    const a = points[n]!;
    const b = points[(n + 1) % 10]!;
    g.fillTriangle(cx, cy, a.x, a.y, b.x, b.y);
  }
}

function acorn(g: Gfx, cx: number, cy: number, r: number): void {
  g.fillStyle(BROWN, 1);
  g.fillEllipse(cx, cy + r * 0.2, r * 1.5, r * 1.7);
  g.fillStyle(DARK_BROWN, 1);
  g.fillEllipse(cx, cy - r * 0.45, r * 1.7, r * 0.9);
  g.fillRect(cx - r * 0.1, cy - r * 1.05, r * 0.2, r * 0.35);
}

/** Draw one upgrade picture centred on (cx, cy), about 2 * r wide. */
export function drawUpgradeIcon(g: Gfx, kind: UpgradeIconKind, cx: number, cy: number, r: number): void {
  switch (kind) {
    case 'power':
      acorn(g, cx, cy + r * 0.1, r * 0.9);
      g.fillStyle(GOLD, 1);
      star(g, cx + r * 0.65, cy - r * 0.65, r * 0.4, r * 0.18);
      break;
    case 'fast':
      g.fillStyle(GREEN, 1);
      g.fillRoundedRect(cx - r, cy - r * 0.55, r * 1.1, r * 0.2, r * 0.1);
      g.fillRoundedRect(cx - r * 0.7, cy - r * 0.1, r * 0.8, r * 0.2, r * 0.1);
      g.fillRoundedRect(cx - r, cy + r * 0.35, r * 1.1, r * 0.2, r * 0.1);
      acorn(g, cx + r * 0.55, cy, r * 0.5);
      break;
    case 'range':
      g.lineStyle(5, GREEN, 1);
      g.strokeCircle(cx, cy, r);
      g.lineStyle(4, GREEN, 0.6);
      g.strokeCircle(cx, cy, r * 0.6);
      g.fillStyle(BROWN, 1);
      g.fillCircle(cx, cy, r * 0.22);
      g.fillStyle(GOLD, 1);
      g.fillTriangle(cx + r * 0.75, cy - r * 0.75, cx + r * 0.35, cy - r * 0.7, cx + r * 0.7, cy - r * 0.35);
      break;
    case 'more': {
      g.fillStyle(BROWN, 1);
      const spots: [number, number][] = [
        [-0.75, -0.2],
        [-0.38, -0.62],
        [0, -0.78],
        [0.38, -0.62],
        [0.75, -0.2],
      ];
      for (const [dx, dy] of spots) g.fillCircle(cx + dx * r, cy + dy * r + r * 0.15, r * 0.24);
      g.fillStyle(GOLD, 1);
      g.fillCircle(cx, cy + r * 0.6, r * 0.3);
      break;
    }
    case 'burst': {
      g.fillStyle(GOLD, 1);
      for (let n = 0; n < 8; n++) {
        const a = (n * Math.PI) / 4;
        const left = a - 0.3;
        const right = a + 0.3;
        g.fillTriangle(
          cx + Math.cos(left) * r * 0.6,
          cy + Math.sin(left) * r * 0.6,
          cx + Math.cos(right) * r * 0.6,
          cy + Math.sin(right) * r * 0.6,
          cx + Math.cos(a) * r,
          cy + Math.sin(a) * r,
        );
      }
      g.fillCircle(cx, cy, r * 0.65);
      g.fillStyle(0xff9800, 1);
      g.fillCircle(cx, cy, r * 0.35);
      break;
    }
    case 'slow':
      g.fillStyle(0xffb300, 1);
      g.fillCircle(cx, cy + r * 0.25, r * 0.65);
      g.fillTriangle(cx - r * 0.55, cy, cx + r * 0.55, cy, cx, cy - r);
      g.lineStyle(4, 0xffffff, 1);
      for (let n = 0; n < 3; n++) {
        const a = (n * Math.PI) / 3;
        g.lineBetween(
          cx - Math.cos(a) * r * 0.4,
          cy + r * 0.25 - Math.sin(a) * r * 0.4,
          cx + Math.cos(a) * r * 0.4,
          cy + r * 0.25 + Math.sin(a) * r * 0.4,
        );
      }
      break;
    case 'eye':
      g.fillStyle(0xffffff, 1);
      g.fillEllipse(cx, cy, r * 2, r * 1.2);
      g.lineStyle(5, GREEN, 1);
      g.strokeEllipse(cx, cy, r * 2, r * 1.2);
      g.fillStyle(GREEN, 1);
      g.fillCircle(cx, cy, r * 0.42);
      g.fillStyle(0x1b1b1b, 1);
      g.fillCircle(cx, cy, r * 0.2);
      break;
    case 'star':
      g.fillStyle(GOLD, 1);
      star(g, cx, cy, r, r * 0.45);
      g.lineStyle(4, 0xb8860b, 1);
      g.strokeCircle(cx, cy, r * 1.05);
      break;
  }
}

/** A padlock with its top at (x, y). */
export function drawLockIcon(g: Gfx, x: number, y: number): void {
  g.lineStyle(5, DARK_BROWN, 1);
  g.strokeCircle(x + 14, y + 6, 9);
  g.fillStyle(DARK_BROWN, 1);
  g.fillRoundedRect(x, y + 6, 28, 24, 5);
  g.fillStyle(GOLD, 1);
  g.fillCircle(x + 14, y + 18, 4);
}

/** One target-mode picture centred on (cx, cy), about 70 wide. */
export function drawTargetModeIcon(g: Gfx, mode: TargetMode, cx: number, cy: number): void {
  const arrow = (dir: 1 | -1): void => {
    g.fillStyle(DARK_BROWN, 1);
    g.fillRoundedRect(cx - 32, cy - 5, 48, 10, 4);
    g.fillTriangle(
      cx + dir * 34,
      cy,
      cx + dir * 8,
      cy - 22,
      cx + dir * 8,
      cy + 22,
    );
  };
  switch (mode) {
    case 'first':
      arrow(1);
      g.fillStyle(GOLD, 1);
      g.fillCircle(cx + 18, cy, 8);
      break;
    case 'last':
      g.fillStyle(DARK_BROWN, 1);
      g.fillRoundedRect(cx - 16, cy - 5, 48, 10, 4);
      g.fillTriangle(cx - 34, cy, cx - 8, cy - 22, cx - 8, cy + 22);
      g.fillStyle(GOLD, 1);
      g.fillCircle(cx - 18, cy, 8);
      break;
    case 'close':
      g.lineStyle(5, GREEN, 1);
      g.strokeCircle(cx, cy, 26);
      g.fillStyle(GOLD, 1);
      g.fillCircle(cx, cy, 9);
      g.fillStyle(BROWN, 1);
      g.fillCircle(cx - 36, cy - 22, 5);
      g.fillCircle(cx + 36, cy + 22, 5);
      break;
    case 'strong':
      g.fillStyle(BROWN, 1);
      g.fillCircle(cx - 30, cy + 14, 5);
      g.fillCircle(cx + 32, cy + 16, 5);
      g.fillStyle(GOLD, 1);
      g.fillCircle(cx, cy, 26);
      g.lineStyle(5, 0xb8860b, 1);
      g.strokeCircle(cx, cy, 26);
      g.fillStyle(0xfff3b0, 1);
      g.fillCircle(cx - 8, cy - 8, 7);
      break;
  }
}

/** Seed sack with a curved arrow dropping into it: "give back". */
export function drawSellIcon(g: Gfx, cx: number, cy: number): void {
  g.fillStyle(0xc8a165, 1);
  g.fillEllipse(cx, cy + 16, 46, 40);
  g.fillStyle(DARK_BROWN, 1);
  g.fillRoundedRect(cx - 10, cy - 6, 20, 8, 3);
  drawSeedIcon(g, cx, cy + 22, 0.45);
  g.lineStyle(6, GREEN, 1);
  g.beginPath();
  g.arc(cx + 2, cy - 14, 22, Math.PI * 1.05, Math.PI * 1.95, false);
  g.strokePath();
  g.fillStyle(GREEN, 1);
  g.fillTriangle(cx + 25, cy - 10, cx + 13, cy - 10, cx + 22, cy + 2);
}
