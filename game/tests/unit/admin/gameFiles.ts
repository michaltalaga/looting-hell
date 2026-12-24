import { existsSync, readFileSync } from "node:fs";
import { dirname, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { JsonObject } from "../../../admin/editor/json.ts";
import type { EditorContent } from "../../../admin/editor/schema.ts";
import { readRecords } from "../../../admin/editor/server/contentFiles.ts";
import { lootingHellFiles } from "../../../admin/lootingHell/contentFiles.ts";
import { FakeView } from "./fakePanelView.ts";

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

interface ModelJson {
  readonly animations?: readonly { readonly name: string }[];
  readonly nodes?: readonly { readonly extras?: { readonly clips?: string } }[];
}

/** The names of the clips a model can play: its own, and those of the file its skeleton names. */
export function clipsOf(url: string): string[] {
  const file = readFileSync(fileAt(url));
  const { animations = [], nodes = [] } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString("utf8")) as ModelJson;
  const shared = nodes.flatMap(({ extras }) => (extras?.clips ? clipsOf(posix.join(posix.dirname(url), extras.clips)) : []));
  return [...animations.map(({ name }) => name), ...shared];
}
