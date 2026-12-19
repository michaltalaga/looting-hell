import { join } from "node:path";
import type { AiJobs } from "../../ai/aiJobs.ts";
import type { CellMaker } from "../../editor/server/gridsApi.ts";
import { sourceFile } from "../../editor/server/sourcesApi.ts";
import { keyOf } from "../sources/aiSources.ts";
import { NORMAL } from "./kitStep.ts";
import type { PictureFiles } from "./pictureFiles.ts";
import { PIECE_EXTENSION, makePiece } from "./pieceMaker.ts";
import { UI_KIT_GRID } from "./uiKitGrid.ts";
import { uiKitSteps } from "./uiKitSteps.ts";

/** Where the game keeps the UI kits, inside its folder: bundled with it, and committed with the content they were made from. */
export const UI_KITS_FOLDER = "src/themes/lootingHell/uiKits";

/** Makes the UI kits' pieces, each from its warband's art and component, by the kit's steps. */
export function uiKitMaker(folders: { readonly contentRoot: string; readonly sources: string }, ai: AiJobs, files: PictureFiles): CellMaker {
  const steps = uiKitSteps(ai, files, (input) => keyOf("ui", input));
  return {
    grid: UI_KIT_GRID,
    folder: join(folders.contentRoot, UI_KITS_FOLDER),
    preview: `${NORMAL}${PIECE_EXTENSION}`,
    make: (order, places, say) => makePiece(order.from, places, steps, files, (path) => sourceFile(folders.sources, path), say),
  };
}
