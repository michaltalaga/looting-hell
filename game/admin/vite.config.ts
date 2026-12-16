import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { chosenBlender, userToolsFolder } from "./blender/chosenBlender.ts";
import { SerialBlender } from "./blender/serialBlender.ts";
import { contentApi } from "./editor/server/contentApi.ts";
import { JobBoard, jobsApi } from "./editor/server/jobBoard.ts";
import { madeFilesApi } from "./editor/server/madeFilesApi.ts";
import { sourcesApi } from "./editor/server/sourcesApi.ts";
import { CONTENT_FOLDER, lootingHellFiles } from "./lootingHell/contentFiles.ts";
import { MODELS_FOLDER, PIPELINE_BLENDER, PIPELINE_MPFB, lootingHellMakers } from "./lootingHell/looks/makers.ts";
import { MODEL_FILES, PICTURE_FILES } from "./lootingHell/sources/modelSource.ts";

/**
 * The content editor, run on the developer's own machine with `npm run admin`. It is never built or
 * deployed: it edits the game's data files in this checkout, which are then committed like code.
 */
const ADMIN_FOLDER = dirname(fileURLToPath(import.meta.url));
const GAME_FOLDER = resolve(ADMIN_FOLDER, "..");
/** The browser tests point the editor at a copy of the content, so they never change the real files. */
const contentRoot = process.env["ADMIN_CONTENT_ROOT"] ?? GAME_FOLDER;
const PIPELINE_FOLDER = resolve(GAME_FOLDER, "..", "pipeline");
/** The files models are made from (imported models, pictures for AI), kept with the pipeline and committed. */
const sourcesRoot = process.env["ADMIN_SOURCES_ROOT"] ?? join(PIPELINE_FOLDER, "sources");
// One Blender at a time, since one may load the whole machine.
const blender = new SerialBlender(chosenBlender({
  env: process.env,
  platform: process.platform,
  arch: process.arch,
  toolsFolder: userToolsFolder(process.env, homedir(), "looting-hell"),
  release: PIPELINE_BLENDER,
  extension: PIPELINE_MPFB,
  fetch: (url) => fetch(url),
}));
const board = new JobBoard();

export default defineConfig({
  root: ADMIN_FOLDER,
  server: {
    port: 5175,
    strictPort: true,
    // The page reads content and models through the API, so a saved or made file must not reload it.
    watch: { ignored: [`**/${CONTENT_FOLDER}/**`, `**/${MODELS_FOLDER}/**`] },
  },
  plugins: [
    contentApi(lootingHellFiles(contentRoot)),
    jobsApi(board),
    sourcesApi(sourcesRoot, [...MODEL_FILES, ...PICTURE_FILES]),
    madeFilesApi(lootingHellMakers({ pipeline: PIPELINE_FOLDER, contentRoot, sources: sourcesRoot }, blender), board),
  ],
});
