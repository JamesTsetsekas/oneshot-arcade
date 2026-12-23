import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('@babylonjs')) return 'babylon';
          if (id.includes('rapier')) return 'rapier';
          if (id.includes('react')) return 'react';
          return undefined;
        },
      },
    },
  },
  test: { environment: 'node', testTimeout: 60000, include: ['tests/**/*.test.ts'] },
});
