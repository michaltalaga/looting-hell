import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Blender } from "../../../blender/blender.ts";
import { FIGHTER_MODEL, FIGHTER_PREVIEW } from "../fighterStep.ts";
import type { FighterStep } from "../fighterStep.ts";

/** Puts the fighter together in Blender from its kit's pieces, as its order gives them (the script's spec), with its clips; then pictures it. */
export function kitFighterStep(blender: Blender, scripts: string, pipelineSources: string): FighterStep {
  return {
    id: "fighter",
    async run(work, places, say) {
      const spec = join(places.scratch, "fighter.json");
      await writeFile(spec, JSON.stringify({ ...work.order.from, name: work.order.typeId }));
      const model = join(places.folder, FIGHTER_MODEL);
      const preview = join(places.folder, FIGHTER_PREVIEW);
      await blender.run(join(scripts, "make_kit_fighter.py"), [spec, pipelineSources, model], say);
      await blender.run(join(scripts, "render_preview.py"), [model, preview], say);
      return { work, picture: preview };
    },
  };
}
