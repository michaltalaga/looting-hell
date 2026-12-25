import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts", "admin/**/*.ts", "tools/**/*.ts"],
      // The entry points only wire real objects together; the end-to-end tests cover them.
      exclude: ["src/main.ts", "src/title.ts", "src/games.ts", "src/tacticsOverlay.ts", "src/trial.ts", "admin/main.ts", "admin/galleryMain.ts", "admin/vite.config.ts", "admin/game.vite.config.ts", "admin/editorServer.ts", "tools/textures/bake.ts", "tools/campPictures/bake.ts", "tools/campPictures/studio.ts", "tools/figures/outfits.ts", "tools/sounds/make.ts"],
      thresholds: { lines: 95, functions: 95, branches: 90, statements: 95 },
    },
  },
});
