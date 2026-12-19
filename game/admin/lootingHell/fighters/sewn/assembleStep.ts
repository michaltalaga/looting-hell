import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Blender } from "../../../blender/blender.ts";
import { clothColour } from "./clothStep.ts";
import { FIGHTER_MODEL, FIGHTER_PREVIEW, fileOf } from "../fighterStep.ts";
import type { FighterStep } from "../fighterStep.ts";
import { sewnOrder } from "./sewnDesign.ts";

/** Puts the fighter together in Blender: its body, its garment sewn to it in its cloth, and its animations; then pictures it. */
export function assembleStep(blender: Blender, scripts: string, pipelineSources: string): FighterStep {
  return {
    id: "fighter",
    async run(work, places, say) {
      const order = sewnOrder(work.order);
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
