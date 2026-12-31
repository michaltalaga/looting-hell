import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { MODELS_FOLDER } from "../../../admin/lootingHell/looks/makers.ts";
import { MADE_LOOKS } from "../../../src/themes/lootingHell/figures/dressedLooks.ts";

/**
 * Blender's stand-in in the browser tests, run as the editor runs Python with bpy: a pipeline script and
 * its arguments, the file to make last. It makes no model: it copies one the game already has (and a
 * picture of the pipeline's for a preview), so a test of the Generate button runs in a second, anywhere.
 */
const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const model = (...path: string[]) => join(GAME, MODELS_FOLDER, ...path);
const COPIED = {
  "build_body.py": model("bodies", "man.glb"),
  "make_part.py": model("parts", "sword.glb"),
  "make_prop.py": model("props", "barrel.glb"),
  "make_crisp_prop.py": model("props", "barrel.glb"),
  "make_fighter.py": model("bodies", "woman.glb"),
  "make_kit_fighter.py": model("bodies", "woman.glb"),
  "make_clips.py": model("bodies", "woman.glb"),
  "family_clips.py": model("bodies", "woman.glb"),
  "clean_figure.py": model("bodies", "woman.glb"),
  "rig_figure.py": model("bodies", "woman.glb"),
  "draft.py": model("pixel-fighters", "mad-megs-mob.leader.glb"),
  "render_preview.py": join(GAME, "..", "pipeline", "sources", "textures", "linen.jpg"),
} as const;
/** Scripts that make several pictures: each of them, from what it was given to make (a prefix, a folder), a copy of the preview's picture. */
const PICTURE_SETS: Readonly<Record<string, (out: string) => readonly string[]>> = {
  "clay_views.py": (prefix) => [`${prefix}.png`, ...[0, 1, 2, 3].map((index) => `${prefix}-${index}.png`)],
  "prepare_views.py": (folder) => [...[0, 1, 2, 3].map((index) => join(folder, `view${index}.png`)), join(folder, "views.png")],
};
/** A dressed figure whose models make_one.py's stand-in gives to any other. */
const DRESSED = "brute";
/** clean_model.py's stand-ins: a model of the kind it is asked for. */
const CLEANED = { part: model("parts", "sword.glb"), prop: model("props", "barrel.glb"), building: model("props", "house.glb") } as const;

/** Makes a dressed figure's models in the folder of all of them, with a note of what it was made from. */
async function makeDressed(spec: string, folder: string): Promise<void> {
  const { id, outfit } = JSON.parse(await readFile(spec, "utf8")) as { id: string; outfit: unknown };
  for (const look of MADE_LOOKS) await copyFile(model("trial", "dressed", look, `${DRESSED}.glb`), join(folder, look, `${id}.glb`));
  const note = join(folder, "sculpted", "made.json");
  await writeFile(note, JSON.stringify({ ...(JSON.parse(await readFile(note, "utf8")) as object), [id]: outfit }, null, 2));
}

/** A GLB file: how long its header is, that of its JSON with it, where the lengths stand in it, and what its parts are filled up to. */
const GLB_HEADER = 20;
const [WHOLE_LENGTH_AT, JSON_LENGTH_AT] = [8, 12];
const GLB_ALIGNED = 4;

/**
 * Gives a draft every move it is asked for, as draft.py does: one that the copied model lacks is its first move under
 * another name. So a test sees the moves of what a figure holds however soon its draft is there.
 */
async function giveMoves(spec: string, draft: string): Promise<void> {
  const { moves } = JSON.parse(await readFile(spec, "utf8")) as { moves: readonly { id: string }[] };
  const glb = await readFile(draft);
  const jsonEnd = GLB_HEADER + glb.readUInt32LE(JSON_LENGTH_AT);
  const model = JSON.parse(glb.toString("utf8", GLB_HEADER, jsonEnd)) as { animations: readonly { name: string }[] };
  const animations = moves.map(({ id }) => ({ ...(model.animations.find(({ name }) => name === id) ?? model.animations[0]), name: id }));
  const json = Buffer.from(JSON.stringify({ ...model, animations }));
  const padded = Buffer.concat([json, Buffer.alloc(-json.length & (GLB_ALIGNED - 1), " ")]);
  const header = Buffer.from(glb.subarray(0, GLB_HEADER));
  header.writeUInt32LE(glb.length - jsonEnd + GLB_HEADER + padded.length, WHOLE_LENGTH_AT);
  header.writeUInt32LE(padded.length, JSON_LENGTH_AT);
  await writeFile(draft, Buffer.concat([header, padded, glb.subarray(jsonEnd)]));
}

const [script = "", ...args] = process.argv.slice(2);
const out = args.at(-1);
const isDressed = basename(script) === "make_one.py";
const pictures = PICTURE_SETS[basename(script)];
const copied = basename(script) === "clean_model.py" ? CLEANED[args[1] as keyof typeof CLEANED] : COPIED[basename(script) as keyof typeof COPIED];
if (!out || (!pictures && !copied && !isDressed)) throw new Error(`The fake Blender doesn't know ${script}`);
console.log(`Fake Blender: ${basename(script)} ${args.slice(0, -1).map((arg) => basename(arg)).join(" ")}`);
if (isDressed) await makeDressed(args[0] ?? "", out);
else if (pictures) {
  for (const file of pictures(out)) {
    await mkdir(dirname(file), { recursive: true });
    await copyFile(COPIED["render_preview.py"], file);
  }
} else if (copied) {
  await copyFile(copied, out);
  if (basename(script) === "draft.py") await giveMoves(args[0] ?? "", out);
}
