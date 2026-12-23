import { createHash, randomInt } from "node:crypto";
import { copyFile, mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import type { AiJobs, AiResult } from "../../ai/aiJobs.ts";
import { isJsonObject, textOf } from "../../editor/json.ts";
import type { Drafter, MadeDraft } from "../../editor/server/draftsApi.ts";
import { noteSource, sourceFile } from "../../editor/server/sourcesApi.ts";

/** The picture model: its pictures may be used commercially (FLUX Kommunity licence). */
export const PICTURE_MODEL = { name: "flux-3-image-klein", licence: "FLUX Kommunity licence: commercial use while revenue is under $5M" };
/** The image-to-3D model (TRELLIS.2). */
const MESH_MODEL = { name: "trellis-2-4b", licence: "MIT (TRELLIS.2), DINOv3 licence (its image encoder): commercial use allowed" };
/** How many pictures are made at once, each from its own seed, and their size in pixels. */
const PICTURES_AT_ONCE = 4;
const PICTURE_PIXELS = 1024;
/** The detail of a made mesh: 512 looks nearly as good as 1024 at a quarter of the time (`docs/memory.md`). */
const MESH_RESOLUTION = 512;
const MESH_SEED = 1;
/** The largest seed a picture is given. */
const MAX_SEED = 2 ** 31 - 1;
/** What a picture's prompt is framed in, so an image-to-3D model can read the thing in it: one thing, whole, on a plain light ground. */
const PICTURE_FRAME = "One object alone, whole and centred, seen from the front at a slight angle, on a plain light grey background, evenly lit, no shadow, no text. Hand-painted look like a 16th-century Flemish oil painting, muted earthy colours.";
const PICTURE_NEGATIVE = "several objects, cropped, cut off, people, hands, text, watermark, busy background, dark background";
/** The tag the project's jobs carry on tAIverns, beside what each is for. */
export const PROJECT_TAG = "looting-hell";

/** Today, as the notes of where a source came from date it. */
export const today = () => new Date().toISOString().slice(0, 10);
/** The key an AI job is asked for by, so asking again for the same work finds the job already asked for. */
export const keyOf = (what: string, about: unknown) => `${PROJECT_TAG}-${what}-${createHash("sha256").update(JSON.stringify(about)).digest("hex").slice(0, 24)}`;

/**
 * What a prop's prompt is framed in. A prop is drawn a few dozen pixels tall on the battlefield, so it is
 * drawn for that: thick shapes in a few flat colours. "Each material" keeps like things alike (asked for
 * "each part", FLUX made every skull of a heap another colour), and square from the front turns the
 * thing's face to its own front.
 */
const PROP_FRAME = "A chunky toy-like game prop: simple bold shapes with thick solid parts, no thin or tiny details. Each material is painted in one flat plain colour, only the colours named here, smooth clean surfaces without texture, streaks or patches. All parts joined into one solid object, alone, whole and centred, seen square from the front, facing the viewer, and slightly above, on a plain light grey background, evenly lit, no shadow, no ground under it, no text.";
const PROP_NEGATIVE = "several objects, turned aside, three-quarter view, corner view, cropped, cut off, hands holding it, text, watermark, busy background, dark background, thin twigs, ink lines, hatching, wood grain, stripes, camouflage, noise, gradient, photo";

const framedIn = (frame: string) => (prompt: string): string => `${prompt.trim().replace(/[.\s]+$/, "")}. ${frame}`;
/** The full prompt a picture is made from: of a thing carried or worn, and of a prop. */
export const framedPrompt = framedIn(PICTURE_FRAME);
export const framedProp = framedIn(PROP_FRAME);

/** How a collection's pictures are drawn: the prompt as framed, what to keep out, their size, and the model's own settings where its defaults don't do. */
interface PictureFraming {
  frame(prompt: string): string;
  readonly negative: string;
  readonly width: number;
  readonly height: number;
  readonly settings: Readonly<Record<string, number>>;
}

/** A thing alone, for a 3D model to be made from. */
const THING_PICTURE: PictureFraming = { frame: framedPrompt, negative: PICTURE_NEGATIVE, width: PICTURE_PIXELS, height: PICTURE_PIXELS, settings: {} };

/** A prop alone, for a small crisp 3D model to be made from. */
const PROP_PICTURE: PictureFraming = { ...THING_PICTURE, frame: framedProp, negative: PROP_NEGATIVE };

/**
 * A warband's concept art: the scene its prompt says, wide, as the first concept art was drawn. FLUX's
 * colours come out dull unless the prompt names bright ones, or `cfg` 2.5 meets a negative prompt of dull
 * colours (`docs/memory.md`, 2026-12-17).
 */
const CONCEPT_ART_PICTURE: PictureFraming = {
  frame: (prompt) => prompt,
  negative: "dull, muted, desaturated, brown, sepia, grey, murky, washed out, muddy colours, text, letters, signature, watermark",
  width: 1216,
  height: 832,
  settings: { steps: 16, cfg: 2.5 },
};

/** Drafts pictures of a collection's records from their prompts, several at once, each from a seed of its own: a thing alone on a plain ground, for a 3D model. */
export function pictureDrafter(collection: string, ai: AiJobs, seed = () => randomInt(MAX_SEED)): Drafter {
  return drafterOf(collection, THING_PICTURE, ai, seed);
}

/** Drafts pictures of props from their prompts, several at once, each from a seed of its own: chunky and in flat colours, for a small crisp 3D model. */
export function propPictureDrafter(collection: string, ai: AiJobs, seed = () => randomInt(MAX_SEED)): Drafter {
  return drafterOf(collection, PROP_PICTURE, ai, seed);
}

/** Drafts concept art for a collection's records, such as warbands, from their prompts, several at once, each from a seed of its own. */
export function conceptArtDrafter(collection: string, ai: AiJobs, seed = () => randomInt(MAX_SEED)): Drafter {
  return drafterOf(collection, CONCEPT_ART_PICTURE, ai, seed);
}

function drafterOf(collection: string, framing: PictureFraming, ai: AiJobs, seed: () => number): Drafter {
  return {
    collection,
    async make(from, folder, say) {
      const prompt = isJsonObject(from) ? textOf(from["prompt"]).trim() : "";
      if (!prompt) throw new Error("Write the prompt first");
      const todos = Array.from({ length: PICTURES_AT_ONCE }, () => ({ input: { prompt: framing.frame(prompt), negativePrompt: framing.negative, width: framing.width, height: framing.height, seed: seed(), ...framing.settings } }));
      const results = await ai.run({ kind: "image.generate", model: PICTURE_MODEL.name, todos, tags: ["pictures", collection], key: keyOf("pictures", todos) }, folder, say);
      return results.flatMap((result, index): MadeDraft[] => {
        const [file] = "files" in result ? result.files : [];
        const input = todos[index]?.input;
        if (!file || !input) {
          say(`Picture ${index + 1} failed: ${"failed" in result ? result.failed : "it made no file"}`);
          return [];
        }
        return [{ file, notes: { made: today(), by: "tAIverns", model: PICTURE_MODEL.name, licence: PICTURE_MODEL.licence, ...input } }];
      });
    },
  };
}

/**
 * The 3D model made from a picture kept in the sources folder, by AI: made once and kept beside the
 * picture, with a note of how, so it is made again at another size without the GPU. Gives its path in
 * the sources folder.
 */
export async function meshFromPicture(sources: string, picture: string, ai: AiJobs, tags: readonly string[], say: (line: string) => void): Promise<string> {
  const pictureFile = sourceFile(sources, picture);
  if (!pictureFile || !(await isFile(pictureFile))) throw new Error("Use one of the pictures first");
  const mesh = `${picture.slice(0, -extname(picture).length)}-mesh.glb`;
  const meshFile = sourceFile(sources, mesh);
  if (!meshFile) throw new Error(`The picture's name can't name a model: ${picture}`);
  if (await isFile(meshFile)) {
    say("Using the 3D model made from this picture before.");
    return mesh;
  }
  const folder = await mkdtemp(join(tmpdir(), "looting-hell-mesh-"));
  try {
    const input = { resolution: MESH_RESOLUTION, seed: MESH_SEED };
    const [result] = await ai.run({ kind: "mesh.generate", model: MESH_MODEL.name, todos: [{ input, files: [pictureFile] }], tags: ["models", ...tags], key: keyOf("mesh", { picture, input }) }, folder, say);
    await copyFile(madeGlb(result), meshFile);
    await noteSource(sources, mesh, { made: today(), by: "tAIverns", model: MESH_MODEL.name, licence: MESH_MODEL.licence, from: basename(picture), ...input });
    return mesh;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

function madeGlb(result: AiResult | undefined): string {
  if (!result) throw new Error("The AI job gave no result");
  if ("failed" in result) throw new Error(`The 3D model wasn't made: ${result.failed}`);
  const glb = result.files.find((file) => file.endsWith(".glb"));
  if (!glb) throw new Error("The AI job made no GLB");
  return glb;
}

async function isFile(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isFile();
  } catch {
    return false;
  }
}
