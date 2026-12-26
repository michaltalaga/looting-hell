import { rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { AiJobs } from "../../ai/aiJobs.ts";
import type { Blender } from "../../blender/blender.ts";
import type { BlenderRelease, ExtensionSource } from "../../blender/tools.ts";
import { isJsonObject, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { Maker } from "../../editor/server/madeFilesApi.ts";
import { sourceFile } from "../../editor/server/sourcesApi.ts";
import { meshFromPicture } from "../sources/aiSources.ts";
import { isGrim } from "../terrain/propShapes.ts";
import { CLEAR, FOR_BATTLE } from "./pixelFigures.ts";

/** The Blender release the pipeline's scripts are written for. */
export const PIPELINE_BLENDER: BlenderRelease = { version: "5.3.1" };

/** MPFB, which makes the bodies, at the commit the pipeline's scripts are written for. */
export const PIPELINE_MPFB: ExtensionSource = { repository: "makehumancommunity/mpfb2", commit: "232321450cb8f1090efb30dd70465c6749dc94d6", folder: "src/mpfb", name: "mpfb" };

/** A prop's size, in the order the scripts that make props take it. */
const PROP_SIZE = ["width", "depth", "height"] as const;

/** The most triangles of a prop made from a picture: about what the props made by script have, so a battlefield of them draws fast. */
const PROP_TRIANGLES = 1500;

/** Where the game keeps its models, inside its folder: committed with the content they were made from. */
export const MODELS_FOLDER = "public/models";

/** Where the makers find what they need: the pipeline's scripts, the checkout they write models into, and the files models are made from. */
export interface MakerFolders {
  readonly pipeline: string;
  readonly contentRoot: string;
  readonly sources: string;
  /** Where the models made only to be seen in the editor are kept. */
  readonly pixelDrafts: string;
}

/**
 * Looting Hell's makers: bodies from their sliders, and parts and props from their shapes, from a
 * model imported, or from one AI made from a picture, by the pipeline's Blender scripts; and dressed figures as they
 * stand in the editor, for pixel art.
 */
export function lootingHellMakers(folders: MakerFolders, blender: Blender, ai: AiJobs): readonly Maker[] {
  const scripts = join(folders.pipeline, "blender");
  const models = join(folders.contentRoot, MODELS_FOLDER);
  /** A model made elsewhere, cleaned up for the game: its meshes alone, at the size given, not too many triangles. */
  const cleaned = async (model: string, kind: "part" | "prop", size: number, out: string, say: (line: string) => void) => {
    const file = sourceFile(folders.sources, model);
    if (!file) throw new Error("Choose the model file first");
    await blender.run(join(scripts, "clean_model.py"), [file, kind, String(size), out], say);
  };
  /** A model AI made from a picture, made small and crisp in the picture's own colours, as the battlefield draws props. */
  const crisp = async (picture: string, height: number, out: string, say: (line: string) => void) => {
    const mesh = await meshFromPicture(folders.sources, picture, ai, ["props"], say);
    const [model, drawing] = [mesh, picture].map((source) => join(folders.sources, source)) as [string, string];
    await blender.run(join(scripts, "make_crisp_prop.py"), [model, drawing, String(height), String(PROP_TRIANGLES), out], say);
  };
  /** Runs a script on a file that says what to make the model from, there only meanwhile. */
  const fromSpec = async (script: string, from: Json, args: readonly string[], out: string, say: (line: string) => void) => {
    const spec = `${out}.spec.json`;
    await writeFile(spec, JSON.stringify(from));
    try {
      await blender.run(script, [spec, ...args, out], say);
    } finally {
      await rm(spec, { force: true });
    }
  };
  /** Dressed figures sculpted for pixel art, only to be seen in the editor. */
  const pixelDrafts = (collection: string, folder: string, args: readonly string[]): Maker => ({
    collection,
    folder,
    extension: ".glb",
    make: (from, out, say) => fromSpec(join(folders.pipeline, "dressed", "draft.py"), from, args, out, say),
  });
  return [
    {
      collection: "bodies",
      folder: join(models, "bodies"),
      extension: ".glb",
      make: (from, out, say) => fromSpec(join(scripts, "build_body.py"), from, [join(folders.pipeline, "sources")], out, say),
    },
    pixelDrafts(FOR_BATTLE.drafts, folders.pixelDrafts, []),
    pixelDrafts(CLEAR.drafts, join(folders.pixelDrafts, "clear"), ["--clear"]),
    {
      collection: "parts",
      folder: join(models, "parts"),
      extension: ".glb",
      async make(from, out, say) {
        const what = asObject(from);
        if (what["picture"] !== undefined) return cleaned(await meshFromPicture(folders.sources, textOf(what["picture"]), ai, ["parts"], say), "part", sized("part", what["length"]), out, say);
        if (what["model"] !== undefined) return cleaned(textOf(what["model"]), "part", sized("part", what["length"]), out, say);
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
        if (what["picture"] !== undefined) return crisp(textOf(what["picture"]), sized("prop", size["height"]), out, say);
        if (what["model"] !== undefined) return cleaned(textOf(what["model"]), "prop", sized("prop", size["height"]), out, say);
        const shape = textOf(what["shape"]);
        if (!shape) throw new Error("Choose the prop's shape first");
        const metres = PROP_SIZE.map((key) => String(Number(size[key])));
        const script = isGrim(shape) ? join(folders.pipeline, "scenery", "make.py") : join(scripts, "make_prop.py");
        await blender.run(script, [shape, ...metres, out], say);
      },
    },
  ];
}

/** A thing's length or height in metres, which must be known before its model is made. */
function sized(kind: string, metres: unknown): number {
  if (!(Number(metres) > 0)) throw new Error(`Give the ${kind} its size first`);
  return Number(metres);
}

const asObject = (from: Json): JsonObject => (isJsonObject(from) ? from : {});
