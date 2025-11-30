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
      '/api': 'http://127.0.0.1:5001/ofekleadsforward/us-central1/api'
    }
  }
});
