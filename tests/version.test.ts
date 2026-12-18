import { describe, expect, it } from 'vitest';

const files = import.meta.glob('../public/js/config.js', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

describe('game version', () => {
  it('is in public/js/config.js as MAJOR.MINOR.PATCH with a three-digit patch, like the other arcade games', () => {
    const text = Object.values(files)[0] ?? '';
    const version = /GAME_VERSION\s*=\s*'([^']+)'/.exec(text)?.[1];
    expect(version).toMatch(/^\d+\.\d+\.\d{3}$/);
  });
});
