import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import { chosenAiJobs, taivernsClient } from "./ai/chosenAiJobs.ts";
import { chosenBlender, userCacheFolder } from "./blender/chosenBlender.ts";
import { runProcess } from "./blender/runProcess.ts";
import { SerialBlender } from "./blender/serialBlender.ts";
import { contentApi } from "./editor/server/contentApi.ts";
import { draftsApi } from "./editor/server/draftsApi.ts";
import { gridsApi } from "./editor/server/gridsApi.ts";
import { JobBoard, jobsApi } from "./editor/server/jobBoard.ts";
import { madeFilesApi } from "./editor/server/madeFilesApi.ts";
import { sourcesApi } from "./editor/server/sourcesApi.ts";
import { galleryApi } from "./gallery/server/galleryApi.ts";
import { CONTENT_FOLDER, lootingHellFiles } from "./lootingHell/contentFiles.ts";
import { drawnFighters, fighterMaker, kitFighters, sewnFighters } from "./lootingHell/fighters/fighterMaker.ts";
import { QUATERNIUS_KIT } from "./lootingHell/fighters/kit/quaterniusKit.ts";
import { MODELS_FOLDER, PIPELINE_BLENDER, PIPELINE_MPFB, lootingHellMakers } from "./lootingHell/looks/makers.ts";
import { PROJECT_TAG, conceptArtDrafter, pictureDrafter, propPictureDrafter } from "./lootingHell/sources/aiSources.ts";
import { MODEL_FILES, PICTURE_FILES } from "./lootingHell/sources/modelSource.ts";
import { SHARP_PICTURE_FILES } from "./lootingHell/uiKit/sharpPictureFiles.ts";
import { UI_KITS_FOLDER, uiKitMaker } from "./lootingHell/uiKit/uiKitMaker.ts";
import { MODELLED_CAMP, PAINTED_CAMP } from "./lootingHell/camp/campDesign.ts";
import { CAMPS_FOLDER, campMaker, modelledRecipe, paintedRecipe } from "./lootingHell/camp/campMaker.ts";

/**
 * The content editor, run on the developer's own machine with `npm run admin`. It is never built or
 * deployed: it edits the game's data files in this checkout, which are then committed like code.
 */
const ADMIN_FOLDER = dirname(fileURLToPath(import.meta.url));
const GAME_FOLDER = resolve(ADMIN_FOLDER, "..");
/** The environment, with what `game/.env.local` sets where the environment doesn't, such as the tAIvern to ask (`TAIVERNS_URL`). */
const env = loadEnv("development", GAME_FOLDER, "");
/** The browser tests point the editor at a copy of the content, so they never change the real files. */
const contentRoot = env["ADMIN_CONTENT_ROOT"] ?? GAME_FOLDER;
const PIPELINE_FOLDER = resolve(GAME_FOLDER, "..", "pipeline");
/** The files models are made from (imported models, pictures for AI), kept with the pipeline and committed. */
const sourcesRoot = env["ADMIN_SOURCES_ROOT"] ?? join(PIPELINE_FOLDER, "sources");
const cache = userCacheFolder(env, homedir(), PROJECT_TAG);
/** Pictures drafted by AI, of which only the one kept is committed: in the user's own cache. */
const draftsRoot = env["ADMIN_DRAFTS_ROOT"] ?? join(cache, "drafts");
/** Pictures of the steps a grid's cell was made in, shown in the editor and never committed: in the user's own cache. */
const gridStepsRoot = env["ADMIN_GRID_STEPS_ROOT"] ?? join(cache, "grids");
/** Every version of a grid's cells made, to put an earlier one back in use: in the user's own cache, never committed. */
const gridVersionsRoot = env["ADMIN_GRID_VERSIONS_ROOT"] ?? join(cache, "grid-versions");
/** Public domain paintings and prints kept as concept art, shown in the gallery beside the editor; the browser tests show a few of their own. */
const conceptArtFolder = env["ADMIN_CONCEPT_ART"] ?? resolve(GAME_FOLDER, "..", "concept-art");
// One Blender at a time, since one may load the whole machine.
const blender = new SerialBlender(chosenBlender({
  env,
  platform: process.platform,
  arch: process.arch,
  toolsFolder: join(cache, "tools"),
  release: PIPELINE_BLENDER,
  extension: PIPELINE_MPFB,
  packages: { requirements: join(PIPELINE_FOLDER, "blender", "requirements.txt"), installer: join(PIPELINE_FOLDER, "blender", "install_packages.py") },
  fetch: (url) => fetch(url),
}));
const ai = chosenAiJobs(env, PROJECT_TAG, runProcess, taivernsClient);
const board = new JobBoard();
/** Where the makers find the pipeline, write into the checkout, and keep the files models are made from. */
const pipelineFolders = { pipeline: PIPELINE_FOLDER, contentRoot, sources: sourcesRoot };
const SOURCE_FILES = [...MODEL_FILES, ...PICTURE_FILES];

export default defineConfig({
  root: ADMIN_FOLDER,
  // The game's own files, such as the wardrobe's models, read from where the game reads them.
  publicDir: join(GAME_FOLDER, "public"),
  server: {
    port: 5175,
    strictPort: true,
    // The page reads content and models through the API, so a saved or made file must not reload it.
    watch: { ignored: [`**/${CONTENT_FOLDER}/**`, `**/${MODELS_FOLDER}/**`, `**/${UI_KITS_FOLDER}/**`, `**/${CAMPS_FOLDER}/**`] },
  },
  plugins: [
    contentApi(lootingHellFiles(contentRoot)),
    jobsApi(board),
    sourcesApi(sourcesRoot, SOURCE_FILES),
    draftsApi({ drafts: draftsRoot, sources: sourcesRoot, accept: SOURCE_FILES }, [pictureDrafter("parts", ai), propPictureDrafter("props", ai), conceptArtDrafter("warbands", ai)], board),
    madeFilesApi(lootingHellMakers(pipelineFolders, blender, ai), board),
    gridsApi(
      [
        fighterMaker(pipelineFolders, [drawnFighters(pipelineFolders, blender, ai), kitFighters(QUATERNIUS_KIT, pipelineFolders, blender), sewnFighters(pipelineFolders, blender, ai)]),
        uiKitMaker({ contentRoot, sources: sourcesRoot }, ai, SHARP_PICTURE_FILES),
        campMaker(PAINTED_CAMP, pipelineFolders, paintedRecipe(PAINTED_CAMP, ai, SHARP_PICTURE_FILES), SHARP_PICTURE_FILES),
        campMaker(MODELLED_CAMP, pipelineFolders, modelledRecipe(MODELLED_CAMP, ai, SHARP_PICTURE_FILES, blender, join(PIPELINE_FOLDER, "blender")), SHARP_PICTURE_FILES),
      ],
      { steps: gridStepsRoot, versions: gridVersionsRoot },
      board,
    ),
    galleryApi(conceptArtFolder),
  ],
});
