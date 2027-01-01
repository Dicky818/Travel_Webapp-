import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: false,
      workbox: {
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        globPatterns: ['**/*.{html,css,js,svg,png,ico,webmanifest}'],
        globIgnores: [
          '**/jp-poi-*.js',
          '**/jp-all-railways-*.js',
          '**/jp-all-stations-*.js',
          '**/global-*.js',
          '**/culture-*.js',
          '**/react-pdf*.js',
          '**/pdfExporter-*.js',
          '**/exif-reader-*.js',
          '**/yjs-*.js',
          '**/yjsSync-*.js',
          '**/receiptOcr-*.js',
          '**/maplibre-gl*.js',
        ],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/jp-(poi|all)-.*\.js$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'jp-nationwide-data-v1',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/assets\/(global|culture)-.*\.js$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'global-travel-data-v1',
              expiration: {
                maxEntries: 30,
                maxAgeSeconds: 60 * 60 * 24 * 90,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/assets\/maplibre-gl.*\.js$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'jp-map-engine-v1',
              expiration: {
                maxEntries: 6,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: /\/assets\/(react-pdf|pdfExporter|exif-reader|yjs|yjsSync|receiptOcr).*\.js$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'jp-lazy-addons-v1',
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern:
              /^https:\/\/(tile\.openstreetmap\.org|cyberjapandata\.gsi\.go\.jp|tiles\.openfreemap\.org|[abc]\.basemaps\.cartocdn\.com)\//i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'jp-basemap-tiles-v1',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 60 * 60 * 24 * 14,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
});
