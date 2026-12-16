import type Phaser from 'phaser';

/**
 * The play area is always 1600 x 1200 world units (the "safe area", 4:3).
 * The canvas grows around it: wider on wide screens, taller on narrow ones.
 * Every scene keeps its camera centered on the safe area, so world coordinates mean what they always meant.
 */
export const SAFE_WIDTH = 1600;
export const SAFE_HEIGHT = 1200;
export const SAFE_CENTER = { x: SAFE_WIDTH / 2, y: SAFE_HEIGHT / 2 } as const;
/** The largest visible world: up to 21:9 wide, and up to square (1:1) tall. Wider or taller screens get bars. */
export const MAX_VIEW_WIDTH = 2800;
export const MAX_VIEW_HEIGHT = 1600;
/** The smallest comfortable tap on a screen, in CSS pixels. */
export const MIN_TAP_CSS_PX = 44;
/** The smallest tap target in world units (see AGENTS.md rule 7). */
export const TAP_UNITS = 110;
export const MAX_UI_SCALE = 1.8;

export interface ViewRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/** The world rectangle the screen shows, for a canvas of this many game units, centered on the safe area. */
export function viewFor(gameWidth: number, gameHeight: number): ViewRect {
  const width = Math.min(Math.max(gameWidth, SAFE_WIDTH), MAX_VIEW_WIDTH);
  const height = Math.min(Math.max(gameHeight, SAFE_HEIGHT), MAX_VIEW_HEIGHT);
  const left = SAFE_CENTER.x - width / 2;
  const top = SAFE_CENTER.y - height / 2;
  return { left, top, right: left + width, bottom: top + height, width, height };
}

/** True when the screen is taller than it is wide. The game asks to be turned sideways. */
export function isPortrait(gameWidth: number, gameHeight: number): boolean {
  return gameHeight > gameWidth;
}

/**
 * How much bigger the HUD and menu buttons get so a 110-unit button is still about 44 CSS pixels.
 * `cssPerUnit` is CSS pixels on screen per world unit. 1 on an iPad, desktop or any window 480 px tall or more.
 */
export function uiScaleFor(cssPerUnit: number): number {
  if (!(cssPerUnit > 0)) return 1;
  const wanted = MIN_TAP_CSS_PX / (TAP_UNITS * cssPerUnit);
  return Math.min(MAX_UI_SCALE, Math.max(1, wanted));
}

/** Everything a scene needs to lay itself out. */
export interface ViewContext {
  view: ViewRect;
  /** CSS pixels per world unit. */
  cssPerUnit: number;
  uiScale: number;
  portrait: boolean;
}

export function contextFor(gameWidth: number, gameHeight: number, cssWidth: number): ViewContext {
  const cssPerUnit = gameWidth > 0 ? cssWidth / gameWidth : 1;
  return {
    view: viewFor(gameWidth, gameHeight),
    cssPerUnit,
    uiScale: uiScaleFor(cssPerUnit),
    portrait: isPortrait(gameWidth, gameHeight),
  };
}

/** The context for the scene's screen right now. */
export function contextOf(scene: Phaser.Scene): ViewContext {
  const { gameSize, displaySize } = scene.scale;
  return contextFor(gameSize.width, gameSize.height, displaySize.width);
}

/** Put the scene's camera on the safe area's middle, at this zoom (the visible world shrinks as it grows). */
export function centerCamera(scene: Phaser.Scene, zoom = 1): void {
  const camera = scene.cameras.main;
  camera.setZoom(zoom);
  camera.centerOn(SAFE_CENTER.x, SAFE_CENTER.y);
}

/**
 * Keep a scene's camera centered, now and whenever the screen changes size or turns.
 * `rebuild` (optional) redraws the scene's pictures for the new size: all children are cleared first.
 * Returns the current context.
 */
export function bindView(
  scene: Phaser.Scene,
  options: { rebuild?: (ctx: ViewContext) => void; zoom?: (ctx: ViewContext) => number } = {},
): ViewContext {
  const apply = (): ViewContext => {
    const ctx = contextOf(scene);
    centerCamera(scene, options.zoom ? options.zoom(ctx) : 1);
    return ctx;
  };
  const onResize = (): void => {
    if (!scene.sys.isActive() && !scene.sys.isPaused()) return;
    const ctx = apply();
    if (options.rebuild) {
      scene.children.removeAll(true);
      scene.tweens.killAll();
      options.rebuild(ctx);
    }
  };
  scene.scale.on('resize', onResize);
  scene.events.once('shutdown', () => scene.scale.off('resize', onResize));
  scene.events.once('destroy', () => scene.scale.off('resize', onResize));
  const ctx = apply();
  options.rebuild?.(ctx);
  return ctx;
}

/** The view a zoomed overlay shows: a dim must cover it. Zooming in shrinks the visible world. */
export function zoomedView(view: ViewRect, zoom: number): ViewRect {
  const width = view.width / zoom;
  const height = view.height / zoom;
  const left = SAFE_CENTER.x - width / 2;
  const top = SAFE_CENTER.y - height / 2;
  return { left, top, right: left + width, bottom: top + height, width, height };
}

/** The most an overlay with this much height can grow and still fit the screen. */
export function overlayZoom(ctx: ViewContext, contentHeight: number): number {
  return Math.max(1, Math.min(ctx.uiScale, ctx.view.height / contentHeight));
}
