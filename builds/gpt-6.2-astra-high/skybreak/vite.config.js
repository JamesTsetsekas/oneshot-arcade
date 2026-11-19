import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  css: { postcss: {} },
  build: { rollupOptions: { output: { manualChunks: { engine: ["three"] } } } },
});
