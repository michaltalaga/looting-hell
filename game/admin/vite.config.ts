import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { contentApi } from "./editor/server/contentApi.ts";
import { CONTENT_FOLDER, lootingHellFiles } from "./lootingHell/contentFiles.ts";

/**
 * The content editor, run on the developer's own machine with `npm run admin`. It is never built or
 * deployed: it edits the game's data files in this checkout, which are then committed like code.
 */
const ADMIN_FOLDER = dirname(fileURLToPath(import.meta.url));
const GAME_FOLDER = resolve(ADMIN_FOLDER, "..");
/** The browser tests point the editor at a copy of the content, so they never change the real files. */
const contentRoot = process.env["ADMIN_CONTENT_ROOT"] ?? GAME_FOLDER;

export default defineConfig({
  root: ADMIN_FOLDER,
  server: {
    port: 5175,
    strictPort: true,
    // The page reads content through the API, so a saved file must not reload it.
    watch: { ignored: [`**/${CONTENT_FOLDER}/**`] },
  },
  plugins: [contentApi(lootingHellFiles(contentRoot))],
});
