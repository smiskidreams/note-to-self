import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/__tests__/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/main/**/*.ts", "src/renderer/src/lib/**/*.ts"],
      exclude: ["src/main/index.ts", "src/**/__tests__/**"],
    },
  },
});
