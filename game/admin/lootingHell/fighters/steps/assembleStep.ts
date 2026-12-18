import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Blender } from "../../../blender/blender.ts";
import { clothColour } from "./clothStep.ts";
import { fileOf } from "../fighterStep.ts";
import type { FighterStep } from "../fighterStep.ts";

/** The fighter's model and its picture, as the game and the editor read them in its folder. */
export const FIGHTER_MODEL = "fighter.glb";
export const FIGHTER_PREVIEW = "preview.png";

/** Puts the fighter together in Blender: its body, its garment sewn to it in its cloth, and its animations; then pictures it. */
export function assembleStep(blender: Blender, scripts: string, pipelineSources: string): FighterStep {
  return {
    id: "fighter",
    async run(work, places, say) {
      const { order } = work;
      const spec = { body: order.body.spec, garment: order.garment.pattern, cloth: fileOf(work, "cloth"), colour: clothColour(order) };
      const specFile = join(places.scratch, "fighter.json");
      await writeFile(specFile, JSON.stringify(spec));
      const model = join(places.folder, FIGHTER_MODEL);
      const preview = join(places.folder, FIGHTER_PREVIEW);
      await blender.run(join(scripts, "make_fighter.py"), [specFile, pipelineSources, model], say);
      await blender.run(join(scripts, "render_preview.py"), [model, preview], say);
      return { work, picture: preview };
    },
  };
}
