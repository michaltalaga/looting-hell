import { existsSync, readFileSync } from "node:fs";
import { dirname, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { EditorContent } from "../../../admin/editor/schema.ts";
import { readRecords } from "../../../admin/editor/server/contentFiles.ts";
import { lootingHellFiles } from "../../../admin/lootingHell/contentFiles.ts";
import { IN_GAME_MADE_FROM, MadePixelFigures } from "../../../admin/lootingHell/looks/pixelFigures.ts";
import type { PixelFigures } from "../../../admin/lootingHell/looks/pixelFigures.ts";
import { FakeView } from "./fakePanelView.ts";
import { MemoryMadeFiles } from "./memoryMadeFiles.ts";

const GAME = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const PUBLIC = resolve(GAME, "public");
export const MODELS = resolve(PUBLIC, "models");

/** Where on disk what the page reads at this address is. */
export const fileAt = (url: string): string => resolve(PUBLIC, url.slice(1));

/** The records of every collection as the game has them: those its code gives, and those in its files. */
export async function gameRecords(content: EditorContent): Promise<Map<string, readonly JsonObject[]>> {
  const files = new Map<string, JsonObject[]>(await Promise.all(lootingHellFiles(GAME).map(async (from) => [from.id, await readRecords(from)] as const)));
  return new Map(content.collections.map((collection) => [collection.id, collection.given ?? files.get(collection.id) ?? []]));
}

/** The editor on the game's own files, where every model in the models folder was made. */
export class FilesView extends FakeView {
  constructor(collection: string, recordId: string, records: ReadonlyMap<string, readonly JsonObject[]>) {
    super(collection, recordId);
    this.records = new Map([...records].map(([id, some]) => [id, [...some]]));
  }

  override madeFileUrl(collection: string, recordId: string): string | null {
    return existsSync(resolve(MODELS, collection, `${recordId}.glb`)) ? `/models/${collection}/${recordId}.glb` : null;
  }
}

/** Dressed figures' models for pixel art as the game has them; one of a figure changed since is still being made. */
export function gamePixels(): PixelFigures {
  const madeFrom = JSON.parse(readFileSync(fileAt(IN_GAME_MADE_FROM), "utf8")) as JsonObject;
  return new MadePixelFigures(new MemoryMadeFiles(), new Map(Object.entries(madeFrom)));
}

interface ModelJson {
  readonly accessors?: readonly { readonly max?: readonly number[] }[];
  readonly animations?: readonly { readonly name: string; readonly samplers: readonly { readonly input: number }[] }[];
  readonly nodes?: readonly { readonly extras?: { readonly clips?: string } }[];
}

const modelJson = (file: Buffer): ModelJson => JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString("utf8")) as ModelJson;

/** The names of the clips a model can play: its own, and those of the file its skeleton names. */
export function clipsOf(url: string): string[] {
  const { animations = [], nodes = [] } = modelJson(readFileSync(fileAt(url)));
  const shared = nodes.flatMap(({ extras }) => (extras?.clips ? clipsOf(posix.join(posix.dirname(url), extras.clips)) : []));
  return [...animations.map(({ name }) => name), ...shared];
}

/** How long a clip of a model's own takes, in seconds; null where it has none of that name. */
export function clipSeconds(url: string, clip: string): number | null {
  const { accessors = [], animations = [] } = modelJson(readFileSync(fileAt(url)));
  const found = animations.find(({ name }) => name === clip);
  return found ? Math.max(...found.samplers.map(({ input }) => accessors[input]?.max?.[0] ?? 0)) : null;
}
