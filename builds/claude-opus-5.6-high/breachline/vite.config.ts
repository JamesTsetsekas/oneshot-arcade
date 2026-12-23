import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5920, strictPort: true },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 3000,
    rollupOptions: { output: { manualChunks: (id: string) => id.includes('@babylonjs') ? 'babylon' : id.includes('node_modules/react') || id.includes('scheduler') ? 'react' : undefined } },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 120000 },
});
