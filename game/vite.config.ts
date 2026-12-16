import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  // Four pages: the title screen the game opens on, the camp, the skirmish, and the physics test bench; only the last two load the 3D engine.
  build: { rolldownOptions: { input: { title: "index.html", camp: "camp.html", battle: "battle.html", physics: "physics.html" } } },
});
