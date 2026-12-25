import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";
import { keptFiles } from "../tools/site/keptFiles.ts";
import { listsAnew } from "../tools/site/listsAnew.ts";
import { CONTENT_ROOT, EDITOR_SERVER } from "./editorServer.ts";

/**
 * The game on the developer's own machine (`npm start`): its pages, its Worker with the saved games, and the content
 * editor beside them at /admin/, so that a fighter is edited from the game itself. What is deployed is built by the
 * game's own `vite.config.ts`, with no editor in it.
 */
export default defineConfig({
  root: CONTENT_ROOT,
  // Apart from the editor's own server, which may run at the same time.
  cacheDir: "node_modules/.vite-game",
  // A page changes only when it is opened again: a file saved meanwhile would throw the player out of a battle.
  server: { port: 5174, strictPort: true, hmr: false },
  plugins: [keptFiles("models"), listsAnew("src"), cloudflare(), ...EDITOR_SERVER],
});
