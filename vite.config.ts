import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { VitePWA } from 'vite-plugin-pwa';

// One version for the whole game, in the same place and form as the other arcade games: public/js/config.js.
const versionFile = readFileSync(new URL('./public/js/config.js', import.meta.url), 'utf-8');
const gameVersion = /GAME_VERSION\s*=\s*'([^']+)'/.exec(versionFile)?.[1] ?? '0.0.000';

export default defineConfig({
  base: '/leafguard/',
  define: {
    __APP_VERSION__: JSON.stringify(gameVersion),
  },
  server: {
    headers: {
      'Cache-Control': 'no-store',
    },
  },
  plugins: [
    VitePWA({
      // 'prompt': a new version waits until the title screen switches it on (src/platform/update.ts).
      registerType: 'prompt',
      includeAssets: ['icons/apple-touch-icon-180.png'],
      manifest: {
        name: 'Leafguard: Treehouse Defenders',
        short_name: 'Leafguard',
        description: 'Garden friends defend their treehouse from wobbly jelly gloops.',
        start_url: '/leafguard/',
        scope: '/leafguard/',
        display: 'fullscreen',
        display_override: ['fullscreen', 'standalone'],
        orientation: 'landscape',
        background_color: '#CDE8B0',
        theme_color: '#CDE8B0',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,svg,json,webmanifest,woff2,mp3}'],
        // The songs are not part of the install: the game fetches them later into their own cache (src/audio/jukebox.ts).
        globIgnores: ['**/music/**'],
        // scenery.png is about 2.5 MB. The default cap would leave it out of the install.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // Only Vite's own hashed code files may skip the version check. Left to the default, every file in
        // assets/ (our atlases too) was treated as never changing, so an installed iPad kept the old pictures
        // forever: new code asked for boss pictures the old atlas did not have.
        dontCacheBustURLsMatching: /-[A-Za-z0-9_-]{8}\.(?:js|css)$/,
      },
    }),
  ],
});
