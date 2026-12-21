import sharp from "sharp";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { MODELS_FOLDER } from "../../../admin/lootingHell/looks/makers.ts";

/**
 * tAIverns' stand-in in the browser tests, run as the editor runs an AI command: the request's file
 * and the folder to make the files in, with each todo's result written to `result.json`. It makes
 * nothing: a picture is one of the pipeline's textures, a 3D model one the game already has. A camp's
 * piece painted over its guide comes back as the guide itself, as a painting that kept its lines, with a
 * block of a house in its middle, so the steps after it find a building to cut out of the plain white.
 */
const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const PICTURES = ["iron", "leather", "linen", "wood"].map((name) => join(GAME, "..", "pipeline", "sources", "textures", `${name}.jpg`));
const MODEL = join(GAME, MODELS_FOLDER, "parts", "sword.glb");

const [requestFile = "", folder = ""] = process.argv.slice(2);
const request = JSON.parse(await readFile(requestFile, "utf8")) as { kind: string; tags: readonly string[]; todos: readonly { files?: readonly string[] }[] };
const keepsGuide = request.kind === "image.edit" && request.tags.includes("camp");
console.log(`Fake tAIverns: ${request.kind}, ${request.todos.length} todos`);
const results = await Promise.all(request.todos.map(async (todo, index) => {
  if (keepsGuide) {
    const name = `${index + 1}-1.png`;
    await paintedOver(todo.files?.[0] ?? "", join(folder, name));
    return { files: [name], output: null, seed: index };
  }
  const [from, name] = request.kind.startsWith("mesh.") ? [MODEL, `${index + 1}-1.glb`] : [PICTURES[index % PICTURES.length] ?? "", `${index + 1}-1.jpg`];
  await copyFile(from, join(folder, name));
  return { files: [name], output: null, seed: index };
}));
await writeFile(join(folder, "result.json"), JSON.stringify(results));

/** The guide with a house's block painted in its middle, standing on its lower third. */
async function paintedOver(guide: string, painted: string): Promise<void> {
  const { width, height } = await sharp(guide).metadata();
  const house = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect x="${width * 0.35}" y="${height * 0.35}" width="${width * 0.3}" height="${height * 0.35}" fill="#8a3a20"/></svg>`;
  await sharp(guide).composite([{ input: Buffer.from(house) }]).png().toFile(painted);
}
