import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import type { AiJobs } from "../../ai/aiJobs.ts";
import type { Blender } from "../../blender/blender.ts";
import { textOf } from "../../editor/json.ts";
import type { CellMaker } from "../../editor/server/gridsApi.ts";
import { MODELS_FOLDER } from "../looks/makers.ts";
import { FIGHTER_GRID } from "./fighterGrid.ts";
import { FIGHTER_MODEL, FIGHTER_PREVIEW, fighterOrder } from "./fighterStep.ts";
import type { FighterRecipe, FighterWork } from "./fighterStep.ts";
import { DRAWN_RECIPE } from "./drawn/drawnDesign.ts";
import { drawnSteps } from "./drawn/drawnSteps.ts";
import type { CharacterKit } from "./kit/characterKit.ts";
import { kitRecipe } from "./kit/kitDesign.ts";
import { kitFighterStep } from "./kit/kitStep.ts";
import { assembleStep } from "./sewn/assembleStep.ts";
import { clothStep } from "./sewn/clothStep.ts";
import { SEWN_RECIPE } from "./sewn/sewnDesign.ts";

/** Where the game keeps the fighters made for each warband, inside its models: committed with the content they were made from. */
export const FIGHTERS_FOLDER = join(MODELS_FOLDER, "fighters");

/** Where the fighter maker finds what it needs: the pipeline (its scripts, textures and animations), the checkout it writes fighters into, and the sources it keeps AI's pictures in. */
export interface FighterFolders {
  readonly pipeline: string;
  readonly contentRoot: string;
  readonly sources: string;
}

/** Sewn fighters' steps: the garment's cloth drawn, and the whole fighter put together (its garment sewn to its body). */
export function sewnFighters(folders: FighterFolders, blender: Blender, ai: AiJobs): FighterRecipe {
  return { recipe: SEWN_RECIPE, steps: [clothStep(ai, folders.sources), assembleStep(blender, join(folders.pipeline, "blender"), join(folders.pipeline, "sources"))] };
}

/** The steps of fighters made from a character kit's pieces: one, in Blender. */
export function kitFighters(kit: CharacterKit, folders: FighterFolders, blender: Blender): FighterRecipe {
  return { recipe: kitRecipe(kit), steps: [kitFighterStep(kit, blender, join(folders.pipeline, "blender"), join(folders.pipeline, "sources"))] };
}

/** Drawn fighters' steps: drawn by AI in four views, made 3D from them, cleaned, repainted and rigged on their family's body. */
export function drawnFighters(folders: FighterFolders, blender: Blender, ai: AiJobs): FighterRecipe {
  return { recipe: DRAWN_RECIPE, steps: drawnSteps(ai, blender, { scripts: join(folders.pipeline, "blender"), contentRoot: folders.contentRoot, sources: folders.sources }) };
}

/**
 * Makes the fighters' grid's cells: each warband's fighter type, by the steps of the recipe its cell names,
 * leaving a picture of each step. Every way of making fighters there is can be given; the design the
 * editor uses picks which one runs.
 */
export function fighterMaker(folders: FighterFolders, recipes: readonly FighterRecipe[]): CellMaker {
  return {
    grid: FIGHTER_GRID,
    folder: join(folders.contentRoot, FIGHTERS_FOLDER),
    preview: FIGHTER_PREVIEW,
    model: FIGHTER_MODEL,
    async make(order, places, say) {
      let work: FighterWork = { order: fighterOrder(order.row, order.column, order.from), files: new Map() };
      const recipe = textOf(work.order.from["recipe"]);
      const steps = recipes.find((candidate) => candidate.recipe === recipe)?.steps;
      if (!steps) throw new Error(`Fighters made as "${recipe}" can't be made here: ${recipes.map((candidate) => candidate.recipe).join(", ")} can`);
      const scratch = await mkdtemp(join(tmpdir(), "looting-hell-fighter-"));
      try {
        await Promise.all([mkdir(places.folder, { recursive: true }), mkdir(places.steps, { recursive: true })]);
        for (const [index, step] of steps.entries()) {
          say(`Step ${index + 1} of ${steps.length}: ${step.id}`);
          const done = await step.run(work, { folder: places.folder, scratch, shared: places.shared }, say);
          work = done.work;
          if (done.picture) await copyFile(done.picture, join(places.steps, `${index + 1}-${step.id}${extname(done.picture) || ".png"}`));
        }
      } finally {
        await rm(scratch, { recursive: true, force: true });
      }
    },
  };
}
