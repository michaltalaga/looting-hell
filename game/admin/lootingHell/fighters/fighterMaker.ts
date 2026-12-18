import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import type { AiJobs } from "../../ai/aiJobs.ts";
import type { Blender } from "../../blender/blender.ts";
import type { CellMaker } from "../../editor/server/gridsApi.ts";
import { MODELS_FOLDER } from "../looks/makers.ts";
import { FIGHTER_GRID } from "./fighterGrid.ts";
import { fighterOrder } from "./fighterStep.ts";
import type { FighterStep, FighterWork } from "./fighterStep.ts";
import { assembleStep, FIGHTER_MODEL, FIGHTER_PREVIEW } from "./steps/assembleStep.ts";
import { clothStep } from "./steps/clothStep.ts";

/** Where the game keeps the fighters made for each warband, inside its models: committed with the content they were made from. */
export const FIGHTERS_FOLDER = join(MODELS_FOLDER, "fighters");

/** Where the fighter maker finds what it needs: the pipeline (its scripts, textures and animations), the checkout it writes fighters into, and the sources it keeps AI's pictures in. */
export interface FighterFolders {
  readonly pipeline: string;
  readonly contentRoot: string;
  readonly sources: string;
}

/**
 * The steps that make a fighter, in order: its garment's cloth drawn, and the whole fighter put together (its garment sewn to its body). Improving fighters is changing one of them,
 * or putting a new one in the list.
 */
export function fighterSteps(folders: FighterFolders, blender: Blender, ai: AiJobs): readonly FighterStep[] {
  const scripts = join(folders.pipeline, "blender");
  return [clothStep(ai, folders.sources), assembleStep(blender, scripts, join(folders.pipeline, "sources"))];
}

/** Makes the fighters' grid's cells: each warband's fighter type, by the steps given, leaving a picture of each step. */
export function fighterMaker(folders: FighterFolders, steps: readonly FighterStep[]): CellMaker {
  return {
    grid: FIGHTER_GRID,
    folder: join(folders.contentRoot, FIGHTERS_FOLDER),
    preview: FIGHTER_PREVIEW,
    model: FIGHTER_MODEL,
    async make(order, places, say) {
      const scratch = await mkdtemp(join(tmpdir(), "looting-hell-fighter-"));
      try {
        await Promise.all([mkdir(places.folder, { recursive: true }), mkdir(places.steps, { recursive: true })]);
        let work: FighterWork = { order: fighterOrder(order.row, order.column, order.from), files: new Map() };
        for (const [index, step] of steps.entries()) {
          say(`Step ${index + 1} of ${steps.length}: ${step.id}`);
          const done = await step.run(work, { folder: places.folder, scratch }, say);
          work = done.work;
          if (done.picture) await copyFile(done.picture, join(places.steps, `${index + 1}-${step.id}${extname(done.picture) || ".png"}`));
        }
      } finally {
        await rm(scratch, { recursive: true, force: true });
      }
    },
  };
}
