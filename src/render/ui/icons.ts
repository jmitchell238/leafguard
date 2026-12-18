import type Phaser from 'phaser';
import type { TargetMode, UpgradeDef } from '../../data/schema';
import { gloopFrame, projectileFrame } from '../art';
import type { Margins } from './place';

/** Pictures for the three upgrade paths. Chosen by what the upgrade changes. */
export type UpgradeIconKind = 'power' | 'pierce' | 'fast' | 'range' | 'more' | 'burst' | 'slow' | 'eye' | 'star';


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
  if (has('pierce') && !has('damage')) return 'pierce';
  return 'power';
}


/** Painted icon keys (cream face, brown outline). Loaded by PreloadScene from public/assets/ui/icons/. */
export const GLYPHS = [
  'play',
  'fastForward',
  'pause',
  'home',
  'gear',
  'restart',
  'check',
  'cross',
  'lock',
  'magnifier',
  'target',
  'arrowRight',
  'arrowLeft',
  'basket',
  'heart',
  'acorn',
] as const;
export type Glyph = (typeof GLYPHS)[number];

export function glyphKey(name: Glyph): string {
  return `ui/icon_${name}`;
}

/** The seed picture used everywhere (counters, prices, sell): the painted acorn icon. */
export const SEED_KEY = glyphKey('acorn');

/** Painted power-up pictures (and 'backpack'), loaded from public/assets/ui/powerups/. */
export function powerupKey(id: string): string {
  return `ui/powerup_${id}`;
}

export const HAND_KEY = 'ui/hand_point';
/** Pointing hand, 420 x 246 px. The fingertip is at this fraction of its width and height (read from the alpha mask). */
export const HAND_TIP = { x: 0.998, y: 0.1721, ratio: 246 / 420 } as const;

export interface HudPiece {
  key: string;
  file: string;
  /** Nine-slice insets in picture pixels: left, right, top, bottom. Leafy corners sit inside them. 0 = not sliced. */
  slice: readonly [number, number, number, number];
  /** Margins of the part where text and pictures go. */
  content: Margins;
}

const NONE = [0, 0, 0, 0] as const;
const NO_MARGIN: Margins = { l: 0, t: 0, r: 0, b: 0 };

/** Painted wood and parchment, cut from art/gen/ui_wood.png by tools/cut-hud-art.py (insets measured from the art). */
export const HUD_ART = {
  board: { key: 'ui/hud_board', file: 'board.png', slice: [48, 48, 48, 48], content: { l: 24, t: 24, r: 24, b: 24 } },
  plank: { key: 'ui/hud_plank', file: 'plank.png', slice: [52, 52, 40, 46], content: { l: 5, t: 16, r: 6, b: 1 } },
  parchment: { key: 'ui/hud_parchment', file: 'parchment.png', slice: [34, 36, 34, 36], content: { l: 6, t: 10, r: 10, b: 7 } },
  frame: { key: 'ui/hud_frame', file: 'frame.png', slice: [38, 38, 38, 38], content: { l: 28, t: 30, r: 25, b: 23 } },
  discBig: { key: 'ui/hud_disc_big', file: 'disc_big.png', slice: NONE, content: NO_MARGIN },
  discSmall: { key: 'ui/hud_disc_small', file: 'disc_small.png', slice: NONE, content: NO_MARGIN },
} as const satisfies Record<string, HudPiece>;
export type HudArt = keyof typeof HUD_ART;

/** One picture inside an icon. Positions and sizes are fractions of the icon's width, centred on (0, 0). */
export interface IconPart {
  key: string;
  x: number;
  y: number;
  size: number;
}

/** Which painted shot goes with the friend's slowing upgrades. */
function slowShot(projectile: string): string {
  return projectile === 'chill_ring' || projectile === 'honey' ? projectile : 'honey';
}

/** Painted shots only fill part of their frame; this scales each so it reads at icon size. */
function shotSize(projectile: string, fill: number): number {
  const share: Record<string, number> = { acorn: 0.48, quill: 0.68, clap: 0.56, honey: 0.53, chill_ring: 0.56 };
  return fill / (share[projectile] ?? 0.55);
}

/** The pictures that make one upgrade icon. Pure, so it can be tested without Phaser. */
export function upgradeIconParts(kind: UpgradeIconKind, projectile: string): IconPart[] {
  const shot = projectileFrame(projectile, 0);
  switch (kind) {
    case 'power':
      return [{ key: shot, x: 0, y: 0, size: shotSize(projectile, 0.62) }];
    case 'pierce':
      return [-0.3, 0, 0.3].map((x) => ({ key: shot, x, y: 0, size: shotSize(projectile, 0.36) }));
    case 'more':
      return [
        { key: shot, x: -0.2, y: 0.12, size: shotSize(projectile, 0.34) },
        { key: shot, x: 0.2, y: 0.12, size: shotSize(projectile, 0.34) },
        { key: shot, x: 0, y: -0.16, size: shotSize(projectile, 0.38) },
      ];
    case 'burst':
      return [
        { key: projectileFrame('clap', 0), x: 0, y: 0, size: shotSize('clap', 0.62) },
      ];
    case 'fast':
      return [{ key: glyphKey('fastForward'), x: 0, y: 0, size: 0.82 }];
    case 'range':
      return [{ key: glyphKey('target'), x: 0, y: 0, size: 0.85 }];
    case 'eye':
      return [{ key: glyphKey('magnifier'), x: 0, y: 0, size: 0.85 }];
    case 'slow':
      return [{ key: projectileFrame(slowShot(projectile), 0), x: 0, y: 0, size: shotSize(slowShot(projectile), 0.62) }];
    case 'star':
      return [{ key: 'ui/star_on', x: 0, y: 0, size: 1.0 }];
  }
}

/** A small pool of images that shows one upgrade icon at a time. */
export class UpgradeIcon {
  readonly root: Phaser.GameObjects.Container;
  private readonly pool: Phaser.GameObjects.Image[] = [];
  private readonly disc: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly width: number,
  ) {
    // A small wood disc keeps pale painted shots (snow, quill, puff) readable on the parchment.
    this.disc = scene.add.image(0, 0, HUD_ART.discSmall.key).setDisplaySize(width * 0.92, width * 0.92);
    for (let n = 0; n < 3; n++) this.pool.push(scene.add.image(0, 0, '__DEFAULT').setVisible(false));
    this.root = scene.add.container(x, y, [this.disc, ...this.pool]);
  }

  show(kind: UpgradeIconKind, projectile: string): void {
    const parts = upgradeIconParts(kind, projectile);
    this.disc.setVisible(parts.some((part) => part.key.startsWith('fx/')));
    this.pool.forEach((image, n) => {
      const part = parts[n];
      if (!part) {
        image.setVisible(false);
        return;
      }
      image.setTexture(part.key);
      image.setPosition(part.x * this.width, part.y * this.width);
      image.setDisplaySize(part.size * this.width, part.size * this.width);
      image.clearTint();
      image.setVisible(true);
    });
  }
}

/** The picture for a target mode: a painted arrow or target, or a painted gloop for "strong". */
export function targetModePart(mode: TargetMode): { key: string } {
  switch (mode) {
    case 'first':
      return { key: glyphKey('arrowRight') };
    case 'last':
      return { key: glyphKey('arrowLeft') };
    case 'close':
      return { key: glyphKey('target') };
    case 'strong':
      return { key: gloopFrame('clay', 'idle', 0) };
  }
}
