import { join } from "node:path";
import { defineConfig } from "vite";
import { savedQuietly } from "./editor/server/savedQuietly.ts";
import { ADMIN_FOLDER, EDITOR_SERVER, GAME_FOLDER, isContent, MADE_FILES } from "./editorServer.ts";

/** The content editor by itself (`npm run admin`). */
export default defineConfig({
  root: ADMIN_FOLDER,
  // The game's own files, such as the wardrobe's models, read from where the game reads them.
  publicDir: join(GAME_FOLDER, "public"),
  server: { port: 5175, strictPort: true, watch: { ignored: [...MADE_FILES] } },
  plugins: [savedQuietly(isContent), ...EDITOR_SERVER],
});
