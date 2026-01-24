import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,svg}'],
        importScripts: ['push.js'],
        globIgnores: ['404.html'],
        navigateFallbackDenylist: [/^\/api\//], // signing in must reach the server
      },
      manifest: {
        id: '/',
        name: 'Li Ruhi',
        short_name: 'Li Ruhi',
        description: 'A quiet daily planner',
        start_url: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#FBF9F4',
        theme_color: '#FBF9F4',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
