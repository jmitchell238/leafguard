import { expect, test } from 'vitest';

const sources = import.meta.glob('../../src/sim/**/*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const forbidden = [
  /from\s+['"]phaser['"]/,
  /\bdocument\b/,
  /\bwindow\b/,
  /Date\.now/,
  /performance\.now/,
  /Math\.random/,
];

test('the sim does not touch the browser, the clock, or randomness', () => {
  const files = Object.keys(sources);
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const text = sources[file] ?? '';
    for (const pattern of forbidden) {
      expect(text, `${file} matches ${pattern}`).not.toMatch(pattern);
    }
  }
});
