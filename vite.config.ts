import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { alphaTab } from '@coderline/alphatab-vite'
import { API_PORT, GENERATE_PATH, LOCAL_HOST, PREVIEW_PORT, WEB_PORT } from './server/settings.ts'
import { CREDENTIALS_PATH } from './src/roadmap/credentials.ts'

const proxy = Object.fromEntries([GENERATE_PATH, CREDENTIALS_PATH].map((path) => [
  path, { target: `http://${LOCAL_HOST}:${API_PORT}`, changeOrigin: true },
]))

export default defineConfig({
  plugins: [react(), alphaTab()],
  base: './',
  server: { host: LOCAL_HOST, port: WEB_PORT, strictPort: true, proxy },
  preview: { host: LOCAL_HOST, port: PREVIEW_PORT, strictPort: true, proxy },
  build: { manifest: 'vite-manifest.json' },
})
