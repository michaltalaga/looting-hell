import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  // Three pages: the game, the skirmish it links to, and the physics test bench; only the last two load the 3D engine.
  build: { rolldownOptions: { input: { game: "index.html", battle: "battle.html", physics: "physics.html" } } },
});
