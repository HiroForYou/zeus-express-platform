import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev only. The API runs in `wrangler dev` (worker/, port 8787). In production the
// front and the API share one origin (Cloudflare Workers + Static Assets), so no proxy.
// API_PROXY_TARGET points the dev server elsewhere, e.g. the old Nest back on :3000.
const apiTarget = (globalThis as { process?: { env?: Record<string, string | undefined> } })
  .process?.env?.API_PROXY_TARGET ?? 'http://localhost:8787'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
})
