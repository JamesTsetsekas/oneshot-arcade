import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/** The dev server injects inline scripts for hot reload; the strict policy applies to builds. */
const relaxCspInDev = { name: 'relax-csp-in-dev', apply: 'serve' as const, transformIndexHtml: (html: string) => html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '') };

export default defineConfig({
  base: './',
  plugins: [react(), relaxCspInDev],
  worker: { format: 'es' },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, assetsInlineLimit: 0 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 180_000, hookTimeout: 180_000 },
});
