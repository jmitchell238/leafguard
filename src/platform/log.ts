import { createStore, get, set } from 'idb-keyval';

/**
 * On-device log. Lines are kept in a ring buffer (last 5000), saved to IndexedDB under their own key
 * (about every 2 seconds and when the page hides) so they survive a reload, and can be shared as a text file.
 * Nothing here may throw or wait: the game must never be slowed or stopped by its own logging.
 */
export type Level = 'info' | 'warn' | 'error';

export const LOG_CAPACITY = 5000;
const MAX_MESSAGE = 600;
const MAX_DATA = 400;

/** Where lines are kept between launches. The device uses IndexedDB; tests pass memory. */
export interface LogStore {
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
}

export interface LoggerOptions {
  capacity?: number;
  /** Milliseconds since this page started. */
  elapsed?: () => number;
  wall?: () => Date;
  store?: LogStore | null;
  flushMs?: number;
  later?: (run: () => void, ms: number) => void;
}

function safeText(value: unknown, max: number): string {
  let text: string;
  try {
    text = typeof value === 'string' ? value : (JSON.stringify(value) ?? String(value));
  } catch {
    try {
      text = String(value);
    } catch {
      text = '[unprintable]';
    }
  }
  text = text.replace(/[\r\n]+/g, ' ');
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

/** `+12345ms 2026-12-18T14:03:22.123Z INFO [input] message {"a":1}` */
export function formatLine(elapsed: number, wall: Date, level: Level, category: string, message: string, data?: unknown): string {
  let stamp: string;
  try {
    stamp = wall.toISOString();
  } catch {
    stamp = '0000-00-00T00:00:00.000Z';
  }
  const ms = Number.isFinite(elapsed) ? Math.max(0, Math.round(elapsed)) : 0;
  const extra = data === undefined ? '' : ` ${safeText(data, MAX_DATA)}`;
  return `+${ms}ms ${stamp} ${level.toUpperCase()} [${safeText(category, 24)}] ${safeText(message, MAX_MESSAGE)}${extra}`;
}

export function createLogger(options: LoggerOptions = {}) {
  const capacity = options.capacity ?? LOG_CAPACITY;
  const elapsed = options.elapsed ?? (() => (typeof performance !== 'undefined' ? performance.now() : 0));
  const wall = options.wall ?? (() => new Date());
  const store = options.store ?? null;
  const flushMs = options.flushMs ?? 2000;
  const later =
    options.later ??
    ((run: () => void, ms: number): void => {
      setTimeout(run, ms);
    });
  let lines: string[] = [];
  let dirty = false;
  let timer = false;
  let started = false;
  let launch = 0;
  const listeners: ((line: string) => void)[] = [];

  function trim(): void {
    if (lines.length > capacity + 256) lines = lines.slice(-capacity);
  }

  function schedule(): void {
    if (timer || !store) return;
    timer = true;
    try {
      later(() => {
        timer = false;
        void flush();
      }, flushMs);
    } catch {
      timer = false;
    }
  }

  function push(line: string): void {
    lines.push(line);
    trim();
    dirty = true;
    for (const listener of listeners) {
      try {
        listener(line);
      } catch {
        // a listener must not stop logging
      }
    }
    schedule();
  }

  async function flush(): Promise<void> {
    if (!store || !started || !dirty) return;
    dirty = false;
    try {
      await store.set('log', lines.slice(-capacity));
    } catch {
      dirty = true;
    }
  }

  function write(level: Level, category: string, message: string, data?: unknown): void {
    try {
      push(formatLine(elapsed(), wall(), level, category, message, data));
    } catch {
      // never throw
    }
  }

  return {
    log: (category: string, message: string, data?: unknown): void => write('info', category, message, data),
    warn: (category: string, message: string, data?: unknown): void => write('warn', category, message, data),
    error: (category: string, message: string, data?: unknown): void => write('error', category, message, data),
    write,
    /** Load the lines kept from earlier launches and add the "=== launch N ===" line. Safe to call once. */
    async start(): Promise<number> {
      if (started) return launch;
      let prior: string[] = [];
      let count = 0;
      if (store) {
        try {
          const stored = await store.get('log');
          if (Array.isArray(stored)) prior = stored.filter((entry): entry is string => typeof entry === 'string').slice(-capacity);
        } catch {
          prior = [];
        }
        try {
          const n = await store.get('launch');
          count = typeof n === 'number' && Number.isFinite(n) ? Math.floor(n) : 0;
        } catch {
          count = 0;
        }
        launch = count + 1;
        try {
          await store.set('launch', launch);
        } catch {
          // keep going without the counter
        }
      } else {
        launch = 1;
      }
      started = true;
      let stamp = '';
      try {
        stamp = wall().toISOString();
      } catch {
        stamp = '';
      }
      lines = [...prior, `=== launch ${launch} === ${stamp}`, ...lines];
      trim();
      dirty = true;
      schedule();
      return launch;
    },
    lines: (): string[] => lines.slice(-capacity),
    text: (): string => lines.slice(-capacity).join('\n'),
    count: (): number => lines.length,
    flush,
    /** Forget every line (and the saved copy). */
    async clear(): Promise<void> {
      lines = [];
      dirty = false;
      if (!store) return;
      try {
        await store.set('log', []);
      } catch {
        // ignore
      }
      write('info', 'log', `cleared (launch ${launch})`);
    },
    onLine(listener: (line: string) => void): void {
      listeners.push(listener);
    },
    launch: (): number => launch,
  };
}

export type Logger = ReturnType<typeof createLogger>;

function deviceLogStore(): LogStore | null {
  try {
    if (typeof indexedDB === 'undefined') return null;
    const db = createStore('leafguard-log', 'kv');
    return { get: (key) => get(key, db), set: (key, value) => set(key, value, db) };
  } catch {
    return null;
  }
}

/** The one logger for the running game. */
export const logger: Logger = createLogger({ store: deviceLogStore() });

export function log(category: string, message: string, data?: unknown): void {
  logger.log(category, message, data);
}
export function logWarn(category: string, message: string, data?: unknown): void {
  logger.warn(category, message, data);
}
export function logError(category: string, message: string, data?: unknown): void {
  logger.error(category, message, data);
}

/** Rate limit: everything passes for `openMs` after start, then at most `perSecond` per second. */
export function createRateLimiter(perSecond: number, openMs: number, startedAt = 0) {
  let windowStart = -Infinity;
  let used = 0;
  return (now: number): boolean => {
    if (now - startedAt < openMs) return true;
    if (now - windowStart >= 1000) {
      windowStart = now;
      used = 0;
    }
    if (used >= perSecond) return false;
    used += 1;
    return true;
  };
}
