import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts", "infra/**/*.ts"],
      // The entry points only wire real objects together: the browser entry is covered by the end-to-end tests,
      // the git deploy entry point by every deploy, which runs it.
      exclude: ["src/main.ts", "infra/**/main.ts"],
      thresholds: { lines: 95, functions: 95, branches: 90, statements: 95 },
    },
  },
});
