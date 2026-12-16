import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Blender } from "../../blender/blender.ts";
import type { BlenderRelease, ExtensionSource } from "../../blender/tools.ts";
import { isJsonObject, textOf } from "../../editor/json.ts";
import type { Maker } from "../../editor/server/madeFilesApi.ts";

/** The Blender release the pipeline's scripts are written for. */
export const PIPELINE_BLENDER: BlenderRelease = { version: "5.3.1" };

/** MPFB, which makes the bodies, at the commit the pipeline's scripts are written for. */
export const PIPELINE_MPFB: ExtensionSource = { repository: "makehumancommunity/mpfb2", commit: "232321450cb8f1090efb30dd70465c6749dc94d6", folder: "src/mpfb", name: "mpfb" };

/** Where the game keeps its models, inside its folder: committed with the content they were made from. */
export const MODELS_FOLDER = "public/models";

/** Looting Hell's makers: bodies from their sliders and parts from their shapes, by the pipeline's Blender scripts. */
export function lootingHellMakers(pipelineFolder: string, contentRoot: string, blender: Blender): readonly Maker[] {
  const scripts = join(pipelineFolder, "blender");
  const models = join(contentRoot, MODELS_FOLDER);
  return [
    {
      collection: "bodies",
      folder: join(models, "bodies"),
      extension: ".glb",
      async make(from, out, say) {
        const spec = `${out}.spec.json`;
        await writeFile(spec, JSON.stringify(from));
        try {
          await blender.run(join(scripts, "build_body.py"), [spec, join(pipelineFolder, "sources", "textures"), out], say);
        } finally {
          await rm(spec, { force: true });
        }
      },
    },
    {
      collection: "parts",
      folder: join(models, "parts"),
      extension: ".glb",
      async make(from, out, say) {
        const shape = isJsonObject(from) ? textOf(from["shape"]) : "";
        if (!shape) throw new Error("Choose the part's shape first");
        await blender.run(join(scripts, "make_part.py"), [shape, out], say);
      },
    },
  ];
}
