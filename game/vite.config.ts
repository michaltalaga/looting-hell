import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  // Six pages: the title screen the game opens on, the player's games, the camp, the skirmish, the physics test bench, and the trial battle; only the last three load the 3D engine.
  build: { rolldownOptions: { input: { title: "index.html", games: "games.html", camp: "camp.html", battle: "battle.html", physics: "physics.html", trial: "trial.html" } } },
});
