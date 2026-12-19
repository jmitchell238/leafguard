import { gameSave } from '../save/device';
import { createRateLimiter, log, logError, logWarn, logger } from './log';
import { buildLogText, browserShareEnv, deviceShortName, logFileName, shareSubject, shareTextFile, type ShareResult } from './logShare';

/**
 * The browser side of the log: startup facts, errors, page life (hide, show, focus, resize), and every raw tap.
 * Phaser's own side (scenes, input, the renderer) is in render/diag.ts. Everything here is wrapped so it can never throw.
 */
const TAP_OPEN_MS = 60_000;
const tapLimit = createRateLimiter(2, TAP_OPEN_MS);
const canvasTapLimit = createRateLimiter(2, TAP_OPEN_MS);
const warnLimit = createRateLimiter(2, TAP_OPEN_MS);

let phaserDowns = 0;
let sceneState: () => string = () => 'no game yet';

/** Phaser calls this for every pointerdown any scene sees, so a tap Phaser never saw can be spotted. */
export function notePhaserTap(): void {
  phaserDowns += 1;
}

export function setSceneStateProvider(provider: () => string): void {
  sceneState = provider;
}

function safe(run: () => void): void {
  try {
    run();
  } catch {
    // diagnostics never throw
  }
}

export function isStandalone(): boolean {
  try {
    const nav = navigator as Navigator & { standalone?: boolean };
    return nav.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
  } catch {
    return false;
  }
}

/** Device and page facts (nothing about the player). */
export function startupInfo(): Record<string, string> {
  const info: Record<string, string> = { version: __APP_VERSION__ };
  safe(() => {
    info.device = deviceShortName(navigator.userAgent, navigator.maxTouchPoints);
    info.userAgent = navigator.userAgent;
    info.screen = `${screen.width}x${screen.height}`;
    info.viewport = `${window.innerWidth}x${window.innerHeight}`;
    info.devicePixelRatio = String(window.devicePixelRatio);
    info.standalone = String(isStandalone());
    info.referrer = document.referrer || '(none)';
    info.url = location.pathname + location.search;
    info.visibility = document.visibilityState;
    info.touchPoints = String(navigator.maxTouchPoints);
    info.online = String(navigator.onLine);
  });
  return info;
}

function flushEverything(why: string): void {
  safe(() => {
    void logger.flush();
    void gameSave().then((store) => store.flush()).catch(() => undefined);
    log('page', `flush (${why})`);
  });
}

function describeTarget(target: EventTarget | null): string {
  const element = target as (Element & { id?: string }) | null;
  if (!element || !element.tagName) return 'none';
  return `${element.tagName}${element.id ? `#${element.id}` : ''}`;
}

export function startDiagnostics(): void {
  safe(() => {
    void logger.start().then((launch) => {
      log('start', `launch ${launch}`, startupInfo());
      safe(() => {
        void navigator.storage?.persisted?.().then((persisted) => log('storage', 'persisted at start', { persisted }));
        void navigator.storage?.estimate?.().then((estimate) => log('storage', 'estimate', { usage: estimate.usage, quota: estimate.quota }));
      });
    });
    log('start', 'page script running', { performanceNow: Math.round(performance.now()), readyState: document.readyState });
  });

  safe(() => {
    window.addEventListener('error', (event) => {
      logError('error', event.message || 'error event', { file: event.filename, line: event.lineno, col: event.colno, stack: event.error?.stack });
    });
    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason as { message?: string; stack?: string } | undefined;
      logError('error', 'unhandled rejection', { reason: reason?.message ?? String(event.reason), stack: reason?.stack });
    });
  });

  safe(() => {
    let inside = false;
    for (const name of ['error', 'warn'] as const) {
      const original = console[name].bind(console);
      console[name] = (...args: unknown[]): void => {
        original(...args);
        if (inside) return;
        inside = true;
        safe(() => {
          const text = args.map((arg) => (typeof arg === 'string' ? arg : arg instanceof Error ? arg.stack ?? arg.message : JSON.stringify(arg))).join(' ');
          if (name === 'error') logError('console', text);
          else logWarn('console', text);
        });
        inside = false;
      };
    }
  });

  safe(() => {
    document.addEventListener('visibilitychange', () => {
      log('page', `visibilitychange ${document.visibilityState}`);
      if (document.visibilityState === 'hidden') flushEverything('hidden');
    });
    window.addEventListener('pagehide', (event) => {
      log('page', 'pagehide', { persisted: event.persisted });
      flushEverything('pagehide');
    });
    window.addEventListener('pageshow', (event) => log('page', 'pageshow', { persisted: event.persisted }));
    window.addEventListener('focus', () => log('page', 'focus'));
    window.addEventListener('blur', () => {
      log('page', 'blur');
      flushEverything('blur');
    });
    window.addEventListener('resize', () => log('page', 'resize', { w: window.innerWidth, h: window.innerHeight }));
    window.addEventListener('orientationchange', () => log('page', 'orientationchange', { w: window.innerWidth, h: window.innerHeight }));
    window.addEventListener('online', () => log('page', 'online'));
    window.addEventListener('offline', () => log('page', 'offline'));
    window.addEventListener('freeze', () => log('page', 'freeze'));
    window.addEventListener('resume', () => log('page', 'resume'));
  });

  // Every raw touch, before Phaser sees it: the first minute in full, then at most 2 a second.
  safe(() => {
    const onPointer = (event: Event): void =>
      safe(() => {
        const pointer = event as PointerEvent;
        if (tapLimit(performance.now())) {
          log('tap', `dom pointerdown window x=${Math.round(pointer.clientX)} y=${Math.round(pointer.clientY)} target=${describeTarget(event.target)} defaultPrevented=${event.defaultPrevented} type=${pointer.pointerType}`);
        }
        const mark = phaserDowns;
        setTimeout(() => {
          if (phaserDowns !== mark || describeTarget(event.target) !== 'CANVAS') return;
          if (warnLimit(performance.now())) logWarn('tap', 'LOST TAP: the canvas got a tap but no Phaser scene saw it', { scenes: sceneState() });
        }, 250);
      });
    window.addEventListener('pointerdown', onPointer, { capture: true, passive: true });
    window.addEventListener(
      'touchstart',
      (event) =>
        safe(() => {
          if (!tapLimit(performance.now())) return;
          const touch = event.touches[0];
          log('tap', `dom touchstart window x=${Math.round(touch?.clientX ?? -1)} y=${Math.round(touch?.clientY ?? -1)} target=${describeTarget(event.target)} touches=${event.touches.length} defaultPrevented=${event.defaultPrevented}`);
        }),
      { capture: true, passive: true },
    );
  });
}

/** The same raw taps, seen on the game canvas itself. */
export function watchCanvas(canvas: HTMLCanvasElement): void {
  safe(() => {
    for (const name of ['pointerdown', 'touchstart'] as const) {
      canvas.addEventListener(
        name,
        (event) =>
          safe(() => {
            if (!canvasTapLimit(performance.now())) return;
            log('tap', `dom ${name} canvas`, { target: describeTarget(event.target), defaultPrevented: event.defaultPrevented });
          }),
        { capture: true, passive: true },
      );
    }
    canvas.addEventListener('webglcontextlost', (event) => logError('gl', 'webglcontextlost', { defaultPrevented: event.defaultPrevented }), false);
    canvas.addEventListener('webglcontextrestored', () => log('gl', 'webglcontextrestored'), false);
  });
}

/** Build the whole log as a text file and hand it to the share sheet (or download it). */
export async function shareLog(): Promise<ShareResult> {
  const now = new Date();
  const info = startupInfo();
  delete info.url;
  const text = buildLogText({ ...info, launch: String(logger.launch()), created: now.toISOString() }, logger.lines());
  return shareTextFile(browserShareEnv(), {
    fileName: logFileName(__APP_VERSION__, now),
    subject: shareSubject(__APP_VERSION__, info.device ?? 'device', now),
    content: text,
  });
}
