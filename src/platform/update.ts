import { registerSW } from 'virtual:pwa-register';

/**
 * New versions wait until the title screen. A reload in the middle of a map would cost Anakin
 * his round, so a waiting version is only switched on while the title screen is showing.
 */
let waiting = false;
let onTitle = false;
let apply: ((reload?: boolean) => Promise<void>) | null = null;
let registration: ServiceWorkerRegistration | undefined;

function applyIfReady(): void {
  if (waiting && onTitle && apply) void apply(true);
}

export function startUpdates(): void {
  apply = registerSW({
    immediate: true,
    onNeedRefresh() {
      waiting = true;
      applyIfReady();
    },
    onRegisteredSW(_url, reg) {
      registration = reg;
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdate();
      });
      setInterval(checkForUpdate, 10 * 60 * 1000);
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
