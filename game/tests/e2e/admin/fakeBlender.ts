import { copyFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { MODELS_FOLDER } from "../../../admin/lootingHell/looks/makers.ts";

/**
 * Blender's stand-in in the browser tests, run as the editor runs Python with bpy: a pipeline script and
 * its arguments, the file to make last. It makes no model: it copies one the game already has, so a
 * test of the Generate button runs in a second, anywhere.
 */
const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const COPIED = { "build_body.py": join("bodies", "man.glb"), "make_part.py": join("parts", "sword.glb"), "make_prop.py": join("props", "barrel.glb") } as const;
/** clean_model.py's stand-ins: a model of the kind it is asked for. */
const CLEANED = { part: join("parts", "sword.glb"), prop: join("props", "barrel.glb") } as const;

const [script = "", ...args] = process.argv.slice(2);
const copied = basename(script) === "clean_model.py" ? CLEANED[args[1] as keyof typeof CLEANED] : COPIED[basename(script) as keyof typeof COPIED];
const out = args.at(-1);
if (!copied || !out) throw new Error(`The fake Blender doesn't know ${script}`);
console.log(`Fake Blender: ${basename(script)} ${args.slice(0, -1).map((arg) => basename(arg)).join(" ")}`);
await copyFile(join(GAME, MODELS_FOLDER, copied), out);
