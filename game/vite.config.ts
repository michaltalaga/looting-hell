import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 5174, strictPort: true },
  preview: { port: 4174, strictPort: true },
  // Four pages: the title screen the game opens on, the player's games, the camp, and the trial battle.
  build: { rolldownOptions: { input: { title: "index.html", games: "games.html", camp: "camp.html", trial: "trial.html" } } },
});
