export default {
  base: "./",
  css: { postcss: { plugins: [] } },
  build: { rollupOptions: { output: { manualChunks: { three: ["three"] } } } },
};
