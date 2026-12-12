import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  server: { port: 5820, strictPort: true },
  build: { chunkSizeWarningLimit: 2400 },
  test: { pool: 'threads', maxWorkers: 1, testTimeout: 120000 },
})
