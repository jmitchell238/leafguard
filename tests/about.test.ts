import { describe, expect, it } from 'vitest';
import { aboutSections, ASSETS, LIBRARIES, PERMISSION_LINE, COPYRIGHT_LINE } from '../src/about/credits';
import ownPkg from '../package.json?raw';
import licenseText from '../LICENSE?raw';
import { blockVisible, clampScroll, maxScroll } from '../src/about/scroll';

import phaserPkg from '../node_modules/phaser/package.json?raw';
import idbPkg from '../node_modules/idb-keyval/package.json?raw';
import zodPkg from '../node_modules/zod/package.json?raw';

const raw: Record<string, string> = {
  '../package.json': ownPkg,
  '../LICENSE': licenseText,
  '../node_modules/phaser/package.json': phaserPkg,
  '../node_modules/idb-keyval/package.json': idbPkg,
  '../node_modules/zod/package.json': zodPkg,
};
const readFileSync = (path: string): string => {
  const text = raw[`../${path}`];
  if (text === undefined) throw new Error(`not loaded: ${path}`);
  return text;
};

const pkg = JSON.parse(readFileSync('package.json')) as { dependencies: Record<string, string>; license: string };

describe('about credits', () => {
  it('lists exactly the runtime dependencies in package.json', () => {
    expect(LIBRARIES.map((l) => l.pkg).sort()).toEqual(Object.keys(pkg.dependencies).sort());
  });

  it('states each library license as its installed package declares it', () => {
    for (const lib of LIBRARIES) {
      const installed = JSON.parse(readFileSync(`node_modules/${lib.pkg}/package.json`)) as { license: string };
      expect(lib.license).toBe(installed.license);
    }
  });

  it('package.json is UNLICENSED and the LICENSE file carries the wording and every third-party part', () => {
    expect(pkg.license).toBe('UNLICENSED');
    const text = readFileSync('LICENSE');
    expect(text).toContain(COPYRIGHT_LINE);
    expect(text).toContain(PERMISSION_LINE);
    for (const l of LIBRARIES) expect(text).toContain(`${l.name} - ${l.license}`);
    for (const a of ASSETS) expect(text).toContain(`${a.name} - ${a.license}`);
  });

  it('has all five sections, with the version', () => {
    const sections = aboutSections('9.9.999');
    expect(sections.map((s) => s.heading)).toEqual(['About', 'Copyright & License', 'Terms of Use', 'Privacy', 'Credits']);
    expect(sections[0]!.paragraphs.join(' ')).toContain('9.9.999');
    expect(sections[0]!.paragraphs.join(' ')).toContain('238 Apps');
  });
});

describe('about scroll', () => {
  it('clamps to the content', () => {
    expect(maxScroll(500, 800)).toBe(0);
    expect(clampScroll(-20, 2000, 800)).toBe(0);
    expect(clampScroll(5000, 2000, 800)).toBe(1200);
    expect(clampScroll(300, 2000, 800)).toBe(300);
  });
  it('shows only blocks wholly inside the window', () => {
    expect(blockVisible(100, 50, 0, 800)).toBe(true);
    expect(blockVisible(100, 50, 120, 800)).toBe(false);
    expect(blockVisible(790, 50, 0, 800)).toBe(false);
  });
});
