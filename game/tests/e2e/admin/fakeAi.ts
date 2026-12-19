import { copyFile, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { MODELS_FOLDER } from "../../../admin/lootingHell/looks/makers.ts";

/**
 * tAIverns' stand-in in the browser tests, run as the editor runs an AI command: the request's file
 * and the folder to make the files in, with each todo's result written to `result.json`. It makes
 * nothing: a picture is one of the pipeline's textures, a 3D model one the game already has. A camp's
 * piece painted over its guide comes back as the guide itself, as a painting that kept its lines, so
 * the steps after it find a building to cut out.
 */
const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const PICTURES = ["iron", "leather", "linen", "wood"].map((name) => join(GAME, "..", "pipeline", "sources", "textures", `${name}.jpg`));
const MODEL = join(GAME, MODELS_FOLDER, "parts", "sword.glb");

const [requestFile = "", folder = ""] = process.argv.slice(2);
const request = JSON.parse(await readFile(requestFile, "utf8")) as { kind: string; tags: readonly string[]; todos: readonly { files?: readonly string[] }[] };
const keepsGuide = request.kind === "image.edit" && request.tags.includes("camp");
console.log(`Fake tAIverns: ${request.kind}, ${request.todos.length} todos`);
const results = await Promise.all(request.todos.map(async (todo, index) => {
  const [from, name] = request.kind === "mesh.generate"
    ? [MODEL, `${index + 1}-1.glb`]
    : keepsGuide
    ? [todo.files?.[0] ?? "", `${index + 1}-1.png`]
    : [PICTURES[index % PICTURES.length] ?? "", `${index + 1}-1.jpg`];
  await copyFile(from, join(folder, name));
  return { files: [name], output: null, seed: index };
}));
await writeFile(join(folder, "result.json"), JSON.stringify(results));
