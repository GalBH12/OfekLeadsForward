import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa';
  
// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
    })
  ],
  server: {
    host: true,
    allowedHosts: [
      "superambitiously-interseaboard-jeana.ngrok-free.dev"
    ],
    proxy: {
      '/api': 'http://localhost:3001'
    }
  }
});
