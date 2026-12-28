import { defineConfig } from "vite";
import { engineShaders } from "./tools/site/engineShaders.ts";
import { gameRelease } from "./tools/site/gameRelease.ts";
import { headStart } from "./tools/site/headStart.ts";
import { keptFiles } from "./tools/site/keptFiles.ts";
import { scriptEdition } from "./tools/site/scriptEdition.ts";
import { threadBeside } from "./tools/site/threadBeside.ts";

export default defineConfig({
  plugins: [gameRelease(import.meta.dirname), keptFiles("models"), engineShaders(), threadBeside("src/recordingThread.ts"), headStart({ pages: ["index.html", "games.html"], scripts: ["camp", "webglRoadCamp"] }), scriptEdition({ pages: ["games.html", "camp.html"], script: "webglRoadCamp", name: "camp-edition" })],
  preview: { port: 4174, strictPort: true },
  build: {
    // One file of several megabytes on purpose: see the 3D engine below.
    chunkSizeWarningLimit: 8000,
    rolldownOptions: {
      // Four pages: the title screen the game opens on, the player's games, the camp, and the trial battle.
      input: { title: "index.html", games: "games.html", camp: "camp.html", trial: "trial.html" },
      // A theme is content alone, asked for in one place (`composition/theme.ts`): a page leaves out what it uses nothing of.
      treeshake: { moduleSideEffects: (id) => !/[\\/]src[\\/]themes[\\/]/.test(id) },
      output: {
        codeSplitting: {
          groups: [
            // Loads the other files when they are needed, so it is in none of them.
            { name: "preload", test: /vite[\\/]preload-helper/, priority: 2 },
            // The 3D engine in one file: split by itself, it came as over 500, and nothing was drawn before the last.
            { name: "engine", test: /node_modules[\\/]@babylonjs/, priority: 1 },
          ],
        },
      },
    },
  },
});
