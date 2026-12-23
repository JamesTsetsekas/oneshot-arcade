import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["tools/**/*.test.ts"], testTimeout: 600000, hookTimeout: 60000, disableConsoleIntercept: true } });
