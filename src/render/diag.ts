import Phaser from 'phaser';
import { audioBus } from '../audio/audio';
import { notePhaserTap, setSceneStateProvider, watchCanvas } from '../platform/diagnostics';
import { createRateLimiter, log } from '../platform/log';

/**
 * Phaser's side of the log: which scenes are running, whether each one's input is on, what every tap hit,
 * big invisible objects that could swallow taps, and the renderer. Every part is wrapped so it can never throw.
 */
const tapLimit = createRateLimiter(2, 60_000);
const watched = new WeakSet<object>();
const tapHits: { scene: string; over: number; top: string }[] = [];

function safe(run: () => void): void {
  try {
    run();
  } catch {
    // diagnostics never throw
  }
}

/** A short description of a game object: type, name, picture, place and size. */
export function describeObject(object: unknown): string {
  const o = object as {
    type?: string;
    name?: string;
    texture?: { key?: string };
    x?: number;
    y?: number;
    width?: number;
    height?: number;
    displayWidth?: number;
    displayHeight?: number;
    depth?: number;
    scene?: { sys?: { settings?: { key?: string } } };
  };
  const parts = [o.type ?? 'object'];
  if (o.name) parts.push(`name=${o.name}`);
  if (o.texture?.key) parts.push(`tex=${o.texture.key}`);
  const w = Math.round(o.displayWidth ?? o.width ?? 0);
  const h = Math.round(o.displayHeight ?? o.height ?? 0);
  parts.push(`at=${Math.round(o.x ?? 0)},${Math.round(o.y ?? 0)}`, `size=${w}x${h}`, `depth=${o.depth ?? 0}`);
  const key = o.scene?.sys?.settings?.key;
  if (key) parts.push(`scene=${key}`);
  return parts.join(' ');
}

function sceneSummary(game: Phaser.Game): string {
  try {
    return game.scene
      .getScenes(false)
      .filter((scene) => game.scene.isActive(scene.sys.settings.key) || game.scene.isPaused(scene.sys.settings.key) || game.scene.isSleeping(scene.sys.settings.key))
      .map((scene) => {
        const key = scene.sys.settings.key;
        const state = game.scene.isActive(key) ? 'active' : game.scene.isPaused(key) ? 'paused' : 'sleeping';
        return `${key}:${state}:input=${scene.input?.enabled ?? 'none'}`;
      })
      .join(' ');
  } catch {
    return 'unknown';
  }
}

/** Log whenever a scene's input is switched on or off. */
function watchInputEnabled(scene: Phaser.Scene): void {
  const input = scene.input as (Phaser.Input.InputPlugin & { __logged?: boolean }) | undefined;
  if (!input || input.__logged) return;
  input.__logged = true;
  const key = scene.sys.settings.key;
  let value = input.enabled;
  Object.defineProperty(input, 'enabled', {
    configurable: true,
    enumerable: true,
    get: () => value,
    set: (next: boolean) => {
      if (next !== value) {
        log('input', `scene=${key} input.enabled=${next}`, { active: scene.sys.isActive() });
      }
      value = next;
    },
  });
}

function watchScene(game: Phaser.Game, scene: Phaser.Scene): void {
  if (watched.has(scene)) return;
  watched.add(scene);
  const key = scene.sys.settings.key;
  for (const name of ['start', 'ready', 'create', 'shutdown', 'sleep', 'wake', 'pause', 'resume', 'destroy'] as const) {
    scene.events.on(name, () => {
      log('scene', `${key} ${name}`, { input: scene.input?.enabled });
      if (name === 'create' || name === 'start') safe(() => watchInputEnabled(scene));
    });
  }
  safe(() => watchInputEnabled(scene));
  safe(() => {
    scene.input?.on('pointerdown', (pointer: Phaser.Input.Pointer, over: unknown[]) => {
      // Every registered scene hears the tap; only scenes that are running count.
      if (!scene.sys.isActive()) return;
      notePhaserTap();
      tapHits.push({ scene: key, over: over?.length ?? 0, top: over && over.length > 0 ? describeObject(over[0]) : 'nothing' });
      if (tapHits.length > 1) return;
      const x = Math.round(pointer.worldX);
      const y = Math.round(pointer.worldY);
      // One line per tap, once every scene has had its say.
      setTimeout(() => {
        const hits = tapHits.splice(0);
        if (!tapLimit(performance.now())) return;
        const hit = hits.filter((h) => h.over > 0);
        const where = hit.length > 0 ? hit.map((h) => `${h.scene}[${h.top}]`).join(' ; ') : 'nothing';
        log('tap', `phaser pointerdown x=${x},${y} hit=${where}`, { scenes: sceneSummary(game) });
      }, 0);
    });
  });
}

let patched = false;

/** Note any interactive object bigger than the board's safe area half: it could be what swallows taps. */
function patchBigInteractive(): void {
  if (patched) return;
  patched = true;
  const proto = Phaser.GameObjects.GameObject.prototype;
  const original = proto.setInteractive;
  proto.setInteractive = function (this: Phaser.GameObjects.GameObject, ...args: Parameters<typeof original>) {
    const result = original.apply(this, args);
    safe(() => {
      const o = this as unknown as { displayWidth?: number; displayHeight?: number };
      const w = o.displayWidth ?? 0;
      const h = o.displayHeight ?? 0;
      if (w * h >= 1600 * 1200 * 0.5) log('input', `big interactive object (can block taps): ${describeObject(this)}`);
    });
    return result;
  } as typeof original;
}

/** Wire the log into a game. Call once, right after `new Phaser.Game`. */
export function watchGame(game: Phaser.Game): void {
  safe(() => patchBigInteractive());
  safe(() => setSceneStateProvider(() => sceneSummary(game)));
  const attach = (): void =>
    safe(() => {
      for (const scene of game.scene.getScenes(false)) watchScene(game, scene);
    });
  safe(() => {
    game.events.once(Phaser.Core.Events.READY, () => {
      attach();
      log('game', 'ready', {
        renderer: game.renderer?.type === Phaser.WEBGL ? 'WEBGL' : game.renderer?.type === Phaser.CANVAS ? 'CANVAS' : String(game.renderer?.type),
        size: `${game.scale.width}x${game.scale.height}`,
        audio: audioBus.debugState(),
        scenes: sceneSummary(game),
      });
      safe(() => {
        if (game.canvas) watchCanvas(game.canvas);
        watchRenderer(game);
      });
    });
    game.events.on(Phaser.Core.Events.BLUR, () => log('game', 'phaser blur'));
    game.events.on(Phaser.Core.Events.FOCUS, () => log('game', 'phaser focus'));
    game.events.on(Phaser.Core.Events.HIDDEN, () => log('game', 'phaser hidden'));
    game.events.on(Phaser.Core.Events.VISIBLE, () => log('game', 'phaser visible'));
    game.events.on(Phaser.Core.Events.PAUSE, () => log('game', 'phaser pause'));
    game.events.on(Phaser.Core.Events.RESUME, () => log('game', 'phaser resume'));
    game.scale.on(Phaser.Scale.Events.RESIZE, (size: Phaser.Structs.Size) => log('game', 'scale resize', { w: size.width, h: size.height }));
    game.scale.on(Phaser.Scale.Events.ORIENTATION_CHANGE, (orientation: string) => log('game', 'orientation', { orientation }));
  });
  // A scene's input plugin may not exist until it first starts: look again whenever the manager changes.
  safe(() => game.events.on(Phaser.Core.Events.POST_STEP, onceAttach(attach)));
}

/** Runs `attach` on the first few frames, so scenes made late are still watched. */
function onceAttach(attach: () => void): () => void {
  let frames = 0;
  return () => {
    if (frames < 600) {
      frames += 1;
      if (frames % 30 === 1) attach();
    }
  };
}

/** The renderer's own events (a lost graphics memory comes back as a restore). */
export function watchRenderer(game: Phaser.Game): void {
  safe(() => {
    game.renderer?.on(Phaser.Renderer.Events.RESTORE_WEBGL, () => log('gl', 'RESTORE_WEBGL (graphics memory came back)'));
  });
}
