import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage } from 'node:http'
import { defineConfig } from 'vite'

function apiProxy(target: string) {
  return {
    target,
    changeOrigin: true,
    bypass(req: IncomingMessage) {
      if (req.headers.accept?.includes('text/html')) {
        return '/index.html'
      }
      return undefined
    },
  }
}

const BACKEND_URL = process.env.VITE_PROXY_TARGET ?? 'http://127.0.0.1:3000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    proxy: {
      '/auth': apiProxy(BACKEND_URL),
      '/users': apiProxy(BACKEND_URL),
      '/products': apiProxy(BACKEND_URL),
      '/receipt-settings': apiProxy(BACKEND_URL),
      '/receipts': apiProxy(BACKEND_URL),
      '/expenses': apiProxy(BACKEND_URL),
      '/reports': apiProxy(BACKEND_URL),
      '/health': apiProxy(BACKEND_URL),
    },
  },
})