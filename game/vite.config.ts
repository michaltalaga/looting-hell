import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  // Two pages: the game, and the skirmish it links to, which alone loads the 3D engine.
  build: { rolldownOptions: { input: { game: "index.html", battle: "battle.html" } } },
});
