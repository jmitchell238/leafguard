import type Phaser from 'phaser';

/**
 * The first four maps' kits load with the game (PreloadScene). Each later theme's kit loads when its map is played, so an iPad
 * does not hold ten big atlases in memory at once.
 */
const LAZY_KITS: Readonly<Record<string, string>> = {
  twilight: 'kit_twilight',
  beach: 'kit_beach',
  mushroom: 'kit_mushroom',
  orchard: 'kit_orchard',
  canyon: 'kit_canyon',
  cloud: 'kit_cloud',
};

/** The atlas a theme loads on demand, or null for the themes that ship with the game. */
export function lazyKitFor(theme: string): string | null {
  return LAZY_KITS[theme] ?? null;
}

/**
 * One texture per frame name, sharing the atlas image.
 * Copying each picture onto its own canvas was large enough to stall startup.
 */
export function promoteAtlas(scene: Phaser.Scene, atlasKey: string): void {
  if (!scene.textures.exists(atlasKey)) return;
  const atlas = scene.textures.get(atlasKey);
  const source = atlas.getSourceImage();
  if (!(source instanceof HTMLImageElement) && !(source instanceof HTMLCanvasElement)) return;
  for (const name of atlas.getFrameNames()) {
    if (name === '__BASE' || scene.textures.exists(name)) continue;
    const frame = atlas.get(name);
    const texture = scene.textures.create(name, source);
    texture?.add('__BASE', 0, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight);
  }
}

/** Make sure this theme's kit is loaded, then call `ready`. Themes that ship with the game call it at once. */
export function ensureKit(scene: Phaser.Scene, theme: string, ready: () => void): void {
  const key = lazyKitFor(theme);
  if (key === null || scene.textures.exists(key)) {
    ready();
    return;
  }
  const base = import.meta.env.BASE_URL;
  scene.load.atlas(key, `${base}assets/${key}.png`, `${base}assets/${key}.json`);
  scene.load.once('complete', () => {
    promoteAtlas(scene, key);
    ready();
  });
  scene.load.start();
}
