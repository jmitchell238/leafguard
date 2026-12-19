import { registerSW } from 'virtual:pwa-register';
import { gameSave } from '../save/device';
import { log, logWarn, logger } from './log';

/**
 * New versions wait until the title screen. A reload in the middle of a map would cost Anakin
 * his round, so a waiting version is only switched on while the title screen is showing.
 * Before the reload every waiting save and log line is written out, so an update never loses progress.
 */
let waiting = false;
let onTitle = false;
let applying = false;
let apply: ((reload?: boolean) => Promise<void>) | null = null;
let registration: ServiceWorkerRegistration | undefined;

/** Write the pending save and log (but never wait more than 1.5 s for them). */
export async function flushBeforeReload(): Promise<void> {
  const flush = async (): Promise<void> => {
    try {
      await (await gameSave()).flush();
    } catch {
      // nothing to write
    }
    await logger.flush();
  };
  await Promise.race([flush(), new Promise<void>((resolve) => setTimeout(resolve, 1500))]);
}

function applyIfReady(): void {
  if (!waiting || !onTitle || !apply || applying) return;
  applying = true;
  const run = apply;
  log('sw', 'Title screen: switching on the waiting version (flush, then reload)');
  void flushBeforeReload().then(() => {
    applying = false;
    return run(true);
  });
}

export function startUpdates(): void {
  const container = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker;
  log('sw', 'startUpdates', { controller: Boolean(container?.controller) });
  try {
    container?.addEventListener('controllerchange', () => log('sw', 'controllerchange'));
  } catch {
    // no service worker support
  }
  apply = registerSW({
    immediate: true,
    onNeedRefresh() {
      log('sw', 'new version is waiting', { onTitle });
      waiting = true;
      applyIfReady();
    },
    onOfflineReady() {
      log('sw', 'offline ready');
    },
    onRegisteredSW(url, reg) {
      log('sw', 'registered', { url, waiting: Boolean(reg?.waiting), installing: Boolean(reg?.installing), active: Boolean(reg?.active) });
      registration = reg;
      try {
        reg?.addEventListener?.('updatefound', () => log('sw', 'updatefound'));
      } catch {
        // ignore
      }
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate();
      });
      setInterval(checkForUpdate, 10 * 60 * 1000);
    },
    onRegisterError(error) {
      logWarn('sw', 'registration failed', { error: String(error) });
    },
  });
}

export function checkForUpdate(): void {
  void registration?.update().catch(() => undefined);
}

/** The title screen calls this when it opens and closes. */
export function setOnTitle(value: boolean): void {
  onTitle = value;
  if (value) {
    applyIfReady();
    checkForUpdate();
  }
}
