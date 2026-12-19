import { access, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Blender } from "../../../blender/blender.ts";
import { steerOf, unsteered } from "../../../editor/grids.ts";
import { isJsonObject, textOf } from "../../../editor/json.ts";
import { sharedFromCell } from "../../../editor/server/gridsApi.ts";
import { FIGHTER_MODEL, FIGHTER_PREVIEW } from "../fighterStep.ts";
import type { FighterStep } from "../fighterStep.ts";
import type { CharacterKit } from "./characterKit.ts";
import { variedFighter } from "./kitVariation.ts";

/**
 * Puts the fighter together in Blender from its kit's pieces, as its order gives them (the script's spec),
 * varied where it is another try, then pictures it. Its clips are the file every fighter on its base body
 * shares, made first where it is missing.
 */
export function kitFighterStep(kit: CharacterKit, blender: Blender, scripts: string, pipelineSources: string): FighterStep {
  return {
    id: "fighter",
    async run(work, places, say) {
      const plain = unsteered(work.order.from);
      const from = variedFighter(kit, isJsonObject(plain) ? plain : {}, steerOf(work.order.from).variation);
      const clips = textOf(from["clips"]);
      const base = from["base"];
      const baseModel = isJsonObject(base) ? textOf(base["model"]) : "";
      await sharedClips(blender, scripts, join(pipelineSources, baseModel), join(pipelineSources, "animations"), join(places.shared, clips), say);
      const spec = join(places.scratch, "fighter.json");
      await writeFile(spec, JSON.stringify({ ...from, name: work.order.typeId, clips: sharedFromCell(clips) }));
      const model = join(places.folder, FIGHTER_MODEL);
      const preview = join(places.folder, FIGHTER_PREVIEW);
      await blender.run(join(scripts, "make_kit_fighter.py"), [spec, pipelineSources, model], say);
      await blender.run(join(scripts, "render_preview.py"), [model, preview], say);
      return { work, picture: preview };
    },
  };
}

/** The clips of every fighter on this base body, made where they aren't yet: whole or not at all, should two fighters make them at once. */
async function sharedClips(blender: Blender, scripts: string, baseModel: string, animations: string, file: string, say: (line: string) => void): Promise<void> {
  if (await exists(file)) return;
  say("Making the clips every fighter on this body shares");
  const making = `${file}.making.glb`;
  await blender.run(join(scripts, "make_clips.py"), [baseModel, animations, making], say);
  await rename(making, file);
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}
