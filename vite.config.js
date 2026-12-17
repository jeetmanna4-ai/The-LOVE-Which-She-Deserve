import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(self)',
}

// `npm run build:single` produces one self-contained HTML file (fonts inlined)
export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  server: {
    host: '127.0.0.1',
    cors: false,
    headers: SECURITY_HEADERS,
  },
  preview: {
    host: '127.0.0.1',
    cors: false,
    headers: SECURITY_HEADERS,
  },
  build: {
    sourcemap: false,
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    chunkSizeWarningLimit: 2000,
  },
}))
