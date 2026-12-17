import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Map scans and bot playthroughs take seconds each, and longer when every file runs at once.
    testTimeout: 60_000,
  },
});
