import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';

// https://vite.dev/config/
export default defineConfig({
  plugins: [solid()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: 'https://r4-r729.onrender.com',
        changeOrigin: true,
        secure: true,
      },
      '/uploads': {
        target: 'https://r4-r729.onrender.com',
        changeOrigin: true,
        secure: true,
      },
    },
  },
  optimizeDeps: {
    include: [
      'axios',
      'socket.io-client',
      'leaflet',
      'lottie-web'
    ],
  },
  build: {
    cssCodeSplit: true,
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/solid-js') || id.includes('node_modules/@solidjs/router')) {
            return 'solid-core';
          }
          if (id.includes('node_modules/leaflet')) {
            return 'leaflet-vendor';
          }
          if (id.includes('node_modules/lucide-solid')) {
            return 'icons-vendor';
          }
          if (id.includes('node_modules/lottie-web')) {
            return 'lottie-vendor';
          }
          if (id.includes('node_modules/axios') || id.includes('node_modules/socket.io-client')) {
            return 'network-vendor';
          }
        },
      },
    },
  },
});
