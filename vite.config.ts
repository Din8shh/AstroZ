/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Must match the GitHub Pages path. CI passes the path from actions/configure-pages;
// locally it defaults to the repository name (Pages paths follow the repo's case).
const base = process.env.VITE_BASE ?? '/AstroZ/';

/** The content files carry notes for the people who write them (`$pending`, `$draft`, `$borrowed`). The app never
    reads those, so a build leaves them out of the download. Tests read the files as they are. */
const contentNotes: Plugin = {
  name: 'astroz-content-notes',
  apply: 'build',
  enforce: 'pre',
  transform(code, id) {
    if (!/\/src\/content\/(te|en)\.json$/.test(id)) return null;
    const entries = Object.entries(JSON.parse(code) as Record<string, unknown>);
    return { code: JSON.stringify(Object.fromEntries(entries.filter(([key]) => !key.startsWith('$')))), map: null };
  },
};

export default defineConfig({
  base,
  plugins: [
    contentNotes,
    react(),
    VitePWA({
      // 'prompt' + update toast (src/app/pwa.ts): a new version waits until the person taps Update, so a reload
      // never drops a half-filled form or in-memory results, and old lazy chunks keep being served until then.
      registerType: 'prompt',
      injectRegister: false, // registered in src/app/pwa.ts
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: base,
        name: 'AstroZ',
        short_name: 'AstroZ',
        description: 'Telugu panchangam and jyotisham, on your phone.',
        lang: 'te',
        dir: 'ltr',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#c8102e', // az-kumkum (light)
        background_color: '#fff8ee', // az-bg (light)
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Icons, the favicon and the web manifest are added by the plugin itself (manifest icons, includeAssets).
        globPatterns: ['**/*.{js,css,html,wasm,data,woff2,json}'],
        // The ephemeris files (swisseph-*.wasm and .data, which Vite emits from swisseph-wasm's own
        // `new URL(..., import.meta.url)` references) are larger than Workbox's 2 MB default.
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['swisseph-wasm'] },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
