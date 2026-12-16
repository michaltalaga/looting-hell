import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Blender } from "../../blender/blender.ts";
import type { BlenderRelease, ExtensionSource } from "../../blender/tools.ts";
import { isJsonObject, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { Maker } from "../../editor/server/madeFilesApi.ts";
import { sourceFile } from "../../editor/server/sourcesApi.ts";

/** The Blender release the pipeline's scripts are written for. */
export const PIPELINE_BLENDER: BlenderRelease = { version: "5.3.1" };

/** MPFB, which makes the bodies, at the commit the pipeline's scripts are written for. */
export const PIPELINE_MPFB: ExtensionSource = { repository: "makehumancommunity/mpfb2", commit: "232321450cb8f1090efb30dd70465c6749dc94d6", folder: "src/mpfb", name: "mpfb" };

/** A prop's size, in the order make_prop.py takes it. */
const PROP_SIZE = ["width", "depth", "height"] as const;

/** Where the game keeps its models, inside its folder: committed with the content they were made from. */
export const MODELS_FOLDER = "public/models";

/** Where the makers find what they need: the pipeline's scripts, the checkout they write models into, and the files models are made from. */
export interface MakerFolders {
  readonly pipeline: string;
  readonly contentRoot: string;
  readonly sources: string;
}

/**
 * Looting Hell's makers: bodies from their sliders, and parts and props from their shapes or from a
 * model made elsewhere, by the pipeline's Blender scripts.
 */
export function lootingHellMakers(folders: MakerFolders, blender: Blender): readonly Maker[] {
  const scripts = join(folders.pipeline, "blender");
  const models = join(folders.contentRoot, MODELS_FOLDER);
  /** A model made elsewhere, cleaned up for the game: its meshes alone, at the size given, not too many triangles. */
  const cleaned = async (from: JsonObject, kind: "part" | "prop", size: number, out: string, say: (line: string) => void) => {
    const file = sourceFile(folders.sources, textOf(from["model"]));
    if (!file) throw new Error("Choose the model file first");
    if (!(size > 0)) throw new Error(`Give the ${kind} its size first`);
    await blender.run(join(scripts, "clean_model.py"), [file, kind, String(size), out], say);
  };
  return [
    {
      collection: "bodies",
      folder: join(models, "bodies"),
      extension: ".glb",
      async make(from, out, say) {
        const spec = `${out}.spec.json`;
        await writeFile(spec, JSON.stringify(from));
        try {
          await blender.run(join(scripts, "build_body.py"), [spec, join(folders.pipeline, "sources"), out], say);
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
        const what = asObject(from);
        if (what["model"] !== undefined) return cleaned(what, "part", Number(what["length"]), out, say);
        const shape = textOf(what["shape"]);
        if (!shape) throw new Error("Choose the part's shape first");
        await blender.run(join(scripts, "make_part.py"), [shape, out], say);
      },
    },
    {
      collection: "props",
      folder: join(models, "props"),
      extension: ".glb",
      async make(from, out, say) {
        const what = asObject(from);
        const size = isJsonObject(what["size"]) ? what["size"] : null;
        if (!size) throw new Error("Give the prop its size first");
        if (what["model"] !== undefined) return cleaned(what, "prop", Number(size["height"]), out, say);
        const shape = textOf(what["shape"]);
        if (!shape) throw new Error("Choose the prop's shape first");
        const metres = PROP_SIZE.map((key) => String(Number(size[key])));
        await blender.run(join(scripts, "make_prop.py"), [shape, ...metres, out], say);
      },
    },
  ];
}

const asObject = (from: Json): JsonObject => (isJsonObject(from) ? from : {});
