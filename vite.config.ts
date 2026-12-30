import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
  build: {
    outDir: 'dist',
    assetsDir: 'chunks',
  },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['assets/**/*'],
      manifest: {
        name: 'أسانسير العجايب — Wonder Elevator',
        short_name: 'أسانسير العجايب',
        description: 'Cutaway dollhouse arcade elevator game',
        theme_color: '#23324D',
        background_color: '#23324D',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        icons: [],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,woff2,svg}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
});
