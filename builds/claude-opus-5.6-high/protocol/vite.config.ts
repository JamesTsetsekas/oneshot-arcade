import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  server: { port: 5930, strictPort: true },
  preview: { port: 5931, strictPort: true },
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 2500, rollupOptions: { output: { manualChunks: (id: string) => (id.includes('@babylonjs') ? 'babylon' : id.includes('node_modules/react') || id.includes('scheduler') ? 'react' : undefined) } } },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 60000, pool: 'forks' },
});
