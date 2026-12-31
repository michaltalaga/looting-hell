import { cp, readFile, rename, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CONTENT_FOLDER } from "../../../admin/lootingHell/contentFiles.ts";
import { MODELS_FOLDER } from "../../../admin/lootingHell/looks/makers.ts";
import { UI_KITS_FOLDER } from "../../../admin/lootingHell/uiKit/uiKitMaker.ts";

/** The editor in the browser tests runs on a port of its own, on a copy of the content, so it never touches the real files or a running editor. */
export const ADMIN_PORT = 5176;
export const ADMIN_URL = `http://127.0.0.1:${ADMIN_PORT}`;
export const ADMIN_CONTENT_ROOT = join(tmpdir(), "looting-hell-admin-e2e");
/** Where the test editor keeps the files models are made from, and the drafts of pictures: only the files the content names, at the start of each run. */
export const ADMIN_SOURCES_ROOT = join(ADMIN_CONTENT_ROOT, "sources");
export const ADMIN_DRAFTS_ROOT = join(ADMIN_CONTENT_ROOT, "drafts");
/** Where the grids' step pictures go, kept out of the user's cache. */
export const ADMIN_GRID_STEPS_ROOT = join(ADMIN_CONTENT_ROOT, "grid-steps");
export const ADMIN_GRID_VERSIONS_ROOT = join(ADMIN_CONTENT_ROOT, "grid-versions");
export const ADMIN_PIXEL_DRAFTS_ROOT = join(ADMIN_CONTENT_ROOT, "pixel-drafts");

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const PIPELINE_SOURCES = join(GAME, "..", "pipeline", "sources");
/** The pieces of dressed figures, which the editor only reads, and from the game itself. */
const WARDROBE = join(GAME, MODELS_FOLDER, "wardrobe");
/** The source folders whose files the content's records name, such as each warband's concept art, so pages that show them find them. */
const NAMED_SOURCES = ["warbands"];
/** Where the game lists the models of dressed figures, which a save brings up to date. */
const FIGURE_LIST_FOLDER = "src/themes/lootingHell/figures";

/** A few pictures of the concept art, with a catalogue of their own, which the test editor's gallery shows. */
export const ADMIN_CONCEPT_ART = join(GAME, "tests", "e2e", "admin", "concept-art");

/** Blender's stand-in, which the test editor runs when Generate is pressed: a command, from the game's folder. */
export const FAKE_BLENDER = "node tests/e2e/admin/fakeBlender.ts";
/** tAIverns' stand-in, which the test editor runs for an AI job. */
export const FAKE_AI = "node tests/e2e/admin/fakeAi.ts";

/** Removes a folder although the editor may still be writing into it: a model asked for by the test before is made to its end. */
const WHILE_WRITTEN_TO = { recursive: true, force: true, maxRetries: 10, retryDelay: 100 };

/** Puts a fresh copy of the game's content, of the models and UI kits made from it, and of the source files it names, where the test editor reads them. */
export async function resetContent(): Promise<void> {
  for (const folder of [ADMIN_SOURCES_ROOT, ADMIN_DRAFTS_ROOT, ADMIN_GRID_STEPS_ROOT, ADMIN_GRID_VERSIONS_ROOT, ADMIN_PIXEL_DRAFTS_ROOT]) await rm(folder, WHILE_WRITTEN_TO);
  for (const folder of NAMED_SOURCES) await cp(join(PIPELINE_SOURCES, folder), join(ADMIN_SOURCES_ROOT, folder), { recursive: true });
  for (const folder of [CONTENT_FOLDER, MODELS_FOLDER, UI_KITS_FOLDER, FIGURE_LIST_FOLDER]) {
    if (await exists(join(GAME, folder))) await putAfresh(join(GAME, folder), join(ADMIN_CONTENT_ROOT, folder));
  }
}

/** Puts a copy of a folder in the old one's place all at once: another file's tests read the content meanwhile. */
async function putAfresh(from: string, to: string): Promise<void> {
  const [fresh, old] = [`${to}.fresh`, `${to}.old`];
  for (const left of [fresh, old]) await rm(left, { recursive: true, force: true });
  await cp(from, fresh, { recursive: true, filter: (path) => path !== WARDROBE });
  if (await exists(to)) await rename(to, old);
  await rename(fresh, to);
  await rm(old, { recursive: true, force: true });
}

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  );
}

/** What the test editor last recorded each model of a collection was made from, such as `parts`. */
export async function madeFrom(collection: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(join(ADMIN_CONTENT_ROOT, MODELS_FOLDER, collection, "made.json"), "utf8")) as Record<string, unknown>;
}

/** What each piece of a warband's UI kit was made from, as the test editor last made them. */
export async function kitMadeFrom(warband: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(join(ADMIN_CONTENT_ROOT, UI_KITS_FOLDER, warband, "made.json"), "utf8")) as Record<string, unknown>;
}

/** A content file as the test editor last saved it, such as `warbands/landsknechts.json`. */
export async function savedContent(file: string): Promise<unknown> {
  return JSON.parse(await readFile(join(ADMIN_CONTENT_ROOT, CONTENT_FOLDER, file), "utf8"));
}
