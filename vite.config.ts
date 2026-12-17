import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
  plugins: [react(), VitePWA({
    registerType: 'prompt',
    workbox: { globPatterns: ['**/*.{js,css,html,png,json,woff2}'], maximumFileSizeToCacheInBytes: 4_000_000,
      runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.startsWith('/img/'), handler: 'CacheFirst', options: { cacheName: 'exercise-images' } }],
      globIgnores: ['img/**'] },
    manifest: { name: 'Mr. Gymnastic', description: 'In da Gym', short_name: 'Mr. Gym', display: 'standalone', start_url: '/',
      background_color: '#0F1115', theme_color: '#0F1115',
      icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] },
  })],
});
