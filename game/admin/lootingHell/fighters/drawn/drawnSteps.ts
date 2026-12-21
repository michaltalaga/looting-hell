import { createHash } from "node:crypto";
import { mkdtemp, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import type { AiJobs } from "../../../ai/aiJobs.ts";
import type { Blender } from "../../../blender/blender.ts";
import { steerOf, unsteered } from "../../../editor/grids.ts";
import type { Steer } from "../../../editor/grids.ts";
import { isJsonObject } from "../../../editor/json.ts";
import { sharedFromCell } from "../../../editor/server/gridsApi.ts";
import { sourceFile } from "../../../editor/server/sourcesApi.ts";
import { MODELS_FOLDER } from "../../looks/makers.ts";
import { PICTURE_MODEL, keyOf } from "../../sources/aiSources.ts";
import { seedFor } from "../colours.ts";
import { FIGHTER_MODEL, FIGHTER_PREVIEW, fileOf, withFile } from "../fighterStep.ts";
import type { FighterStep, FighterWork } from "../fighterStep.ts";
import { fighterSources, keptPicture } from "../keptPicture.ts";
import { sharedFile } from "../sharedFile.ts";
import { LOOSE_CLOTH, TIGHT_CLOTH } from "./bodyFamilies.ts";
import { drawnOrder } from "./drawnDesign.ts";
import type { DrawnOrder } from "./drawnDesign.ts";
import { steeredPrompt } from "./drawnPrompts.ts";

/** Where the drawn fighters' steps find what they need: the pipeline's Blender scripts, the checkout's models and the sources. */
export interface DrawnFolders {
  readonly scripts: string;
  readonly contentRoot: string;
  readonly sources: string;
}

/** The drawn fighters' own scripts, in a folder of the pipeline's. */
const drawnScript = (folders: DrawnFolders, name: string) => join(folders.scripts, "drawn", name);
const CONCEPT_PIXELS = 1024;
/** A four-view sheet: each view about 900 pixels tall, enough for hands with five fingers (2026-12-20). */
const SHEET_PIXELS = 2048;
const MESH_MODEL = "pixal3d";
/** Pixal3D's seed: the views decide the model, so one seed for all. */
const MESH_SEED = 1;
/** Steps between the seeds of one fighter's tries, so each try draws anew. */
const SEED_PER_VARIATION = 7919;
const SEED_RANGE = 2147483647;
const PICTURES = [".png", ".jpg", ".jpeg", ".webp"];
const MODELS = [".glb"];

/** The files the steps leave for the next, by name. */
const FILE = { concept: "concept", guide: "guide", sheet: "sheet", raw: "raw", clean: "clean", clay: "clay", painted: "painted" } as const;

interface DrawnWork {
  readonly order: DrawnOrder;
  readonly steer: Steer;
}

function drawnWork(work: FighterWork): DrawnWork {
  const plain = unsteered(work.order.from);
  return { order: drawnOrder(isJsonObject(plain) ? plain : {}), steer: steerOf(work.order.from) };
}

/** The seed of one step of one try: the same fighter, step and try draw the same picture again. */
function stepSeed(work: DrawnWork, step: string): number {
  return seedFor((work.order.seed + work.steer.variation * SEED_PER_VARIATION) % SEED_RANGE, step);
}

async function fileHash(path: string): Promise<string> {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

interface AiFileRequest {
  readonly what: string;
  readonly kind: string;
  readonly model: string;
  readonly input: Record<string, string | number>;
  readonly files: readonly string[];
  readonly kinds: readonly string[];
}

/** One file AI made from files on this machine; asked again for the same input and files, the job done before is handed back. */
async function aiFile(ai: AiJobs, request: AiFileRequest, scratch: string, say: (line: string) => void): Promise<string> {
  const { what, kind, model, input, files } = request;
  const key = keyOf(`fighter-${what}`, { kind, model, input, files: await Promise.all(files.map(fileHash)) });
  const folder = await mkdtemp(join(scratch, `${what}-`));
  const [result] = await ai.run({ kind, model, todos: [{ input, files }], tags: ["fighters", what], key }, folder, say);
  if (!result || "failed" in result) throw new Error(`The ${what} wasn't made: ${result && "failed" in result ? result.failed : "no result"}`);
  const made = result.files.find((name) => request.kinds.includes(extname(name).toLowerCase()));
  if (!made) throw new Error(`The ${what} job made no file of its kind`);
  return made;
}

/** The fighter's concept art, from the front, drawn from its appearance in the warband's style; kept in the sources. */
export function conceptStep(ai: AiJobs, folders: DrawnFolders): FighterStep {
  return {
    id: "concept",
    async run(work, _places, say) {
      const drawn = drawnWork(work);
      const { prompts } = drawn.order;
      const input = { prompt: steeredPrompt(prompts.concept, drawn.steer.note), negativePrompt: prompts.conceptAvoid, width: CONCEPT_PIXELS, height: CONCEPT_PIXELS, seed: stepSeed(drawn, "concept") };
      const path = await keptPicture(ai, folders.sources, fighterSources(work.order.warbandId, work.order.typeId), "concept", input, say);
      const file = sourceFile(folders.sources, path);
      if (!file) throw new Error(`The concept art can't be read at ${path}`);
      return { work: withFile(work, FILE.concept, file), picture: file };
    },
  };
}

/** The body a fighter is drawn over and rigged on. */
export function bodyFile(folders: DrawnFolders, order: DrawnOrder): string {
  if (order.body.root === "models") return join(folders.contentRoot, MODELS_FOLDER, order.body.path);
  const file = sourceFile(folders.sources, order.body.path);
  if (!file) throw new Error(`The family's body can't be read at ${order.body.path}`);
  return file;
}

/** Its four views on one sheet, painted over its family's body seen in clay from four sides, so they agree in 3D, like its concept art. */
export function viewsStep(ai: AiJobs, blender: Blender, folders: DrawnFolders): FighterStep {
  return {
    id: "views",
    async run(work, places, say) {
      const drawn = drawnWork(work);
      const guide = join(places.scratch, "guide");
      await blender.run(drawnScript(folders, "clay_views.py"), [bodyFile(folders, drawn.order), "guide", guide], say);
      const input = { prompt: steeredPrompt(drawn.order.prompts.views, drawn.steer.note), negativePrompt: drawn.order.prompts.viewsAvoid, width: SHEET_PIXELS, height: SHEET_PIXELS, seed: stepSeed(drawn, "views") };
      const sheet = await aiFile(ai, { what: "views", kind: "image.edit", model: PICTURE_MODEL.name, input, files: [`${guide}.png`, fileOf(work, FILE.concept)], kinds: PICTURES }, places.scratch, say);
      return { work: withFile(withFile(work, FILE.guide, guide), FILE.sheet, sheet), picture: sheet };
    },
  };
}

/** Its 3D model, from the four views cut out of the sheet and framed alike; the guide's outline tells the cut-out which closed-in gaps are the figure's own (a white coif's top). */
export function modelStep(ai: AiJobs, blender: Blender, folders: DrawnFolders): FighterStep {
  return {
    id: "model",
    async run(work, places, say) {
      const views = join(places.scratch, "views");
      await blender.run(drawnScript(folders, "prepare_views.py"), [fileOf(work, FILE.sheet), fileOf(work, FILE.guide), views], say);
      const files = [0, 1, 2, 3].map((index) => join(views, `view${index}.png`));
      const raw = await aiFile(ai, { what: "model", kind: "mesh.reconstruct", model: MESH_MODEL, input: { seed: MESH_SEED }, files, kinds: MODELS }, places.scratch, say);
      return { work: withFile(work, FILE.raw, raw), picture: join(views, "views.png") };
    },
  };
}

/** The model cleaned for the game (one closed surface, a triangle budget, fresh texture), and its clay views for the repaint. */
export function cleanStep(blender: Blender, folders: DrawnFolders): FighterStep {
  return {
    id: "clean",
    async run(work, places, say) {
      const clean = join(places.scratch, "clean.glb");
      const clay = join(places.scratch, "clay");
      await blender.run(drawnScript(folders, "clean_figure.py"), [fileOf(work, FILE.raw), clean], say);
      await blender.run(drawnScript(folders, "clay_views.py"), [clean, "clay", clay], say);
      return { work: withFile(withFile(work, FILE.clean, clean), FILE.clay, clay), picture: `${clay}.png` };
    },
  };
}

/** The model's clay views repainted as the fighter, then painted onto its texture wherever each view sees it squarely. */
export function paintStep(ai: AiJobs, blender: Blender, folders: DrawnFolders): FighterStep {
  return {
    id: "paint",
    async run(work, places, say) {
      const drawn = drawnWork(work);
      const clay = fileOf(work, FILE.clay);
      const input = { prompt: steeredPrompt(drawn.order.prompts.repaint, drawn.steer.note), negativePrompt: drawn.order.prompts.repaintAvoid, width: SHEET_PIXELS, height: SHEET_PIXELS, seed: stepSeed(drawn, "repaint") };
      const repainted = await aiFile(ai, { what: "repaint", kind: "image.edit", model: PICTURE_MODEL.name, input, files: [`${clay}.png`, fileOf(work, FILE.sheet)], kinds: PICTURES }, places.scratch, say);
      const painted = join(places.scratch, "painted.glb");
      await blender.run(drawnScript(folders, "paint_figure.py"), [fileOf(work, FILE.clean), clay, repainted, painted], say);
      return { work: withFile(work, FILE.painted, painted), picture: repainted };
    },
  };
}

/** Rigged on its family's body, its cloth settled; it names the clips every fighter on that body shares, made first where they are missing. */
export function rigStep(blender: Blender, folders: DrawnFolders): FighterStep {
  return {
    id: "rig",
    async run(work, places, say) {
      const { order } = drawnWork(work);
      const body = bodyFile(folders, order);
      await sharedFile(join(places.shared, order.clips), async (making) => {
        say("Making the clips every fighter on this body shares");
        await blender.run(drawnScript(folders, "family_clips.py"), [body, making], say);
      });
      const model = join(places.folder, FIGHTER_MODEL);
      const preview = join(places.folder, FIGHTER_PREVIEW);
      await blender.run(drawnScript(folders, "rig_figure.py"), [fileOf(work, FILE.painted), body, order.looseCloth ? LOOSE_CLOTH : TIGHT_CLOTH, sharedFromCell(order.clips), model], say);
      await blender.run(join(folders.scripts, "render_preview.py"), [model, preview], say);
      return { work, picture: preview };
    },
  };
}

/** The steps that draw a fighter and make it 3D, in order. */
export function drawnSteps(ai: AiJobs, blender: Blender, folders: DrawnFolders): readonly FighterStep[] {
  return [conceptStep(ai, folders), viewsStep(ai, blender, folders), modelStep(ai, blender, folders), cleanStep(blender, folders), paintStep(ai, blender, folders), rigStep(blender, folders)];
}
