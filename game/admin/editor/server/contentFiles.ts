import { readdir } from "node:fs/promises";
import { basename, join } from "node:path";
import { isSafeId } from "../ids.ts";
import { idOf, isJsonObject } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";
import { readJson, writeJson } from "./jsonFile.ts";

/**
 * Where a collection's records live on disk: one file per record in a folder (`<id>.json`),
 * or one file holding them all as a list.
 */
export interface CollectionFiles {
  readonly id: string;
  readonly layout: "folder" | "file";
  /** An absolute path: the folder, or the file. */
  readonly path: string;
}

export async function readRecords(files: CollectionFiles): Promise<JsonObject[]> {
  if (files.layout === "file") return recordsOf(await readJson(files.path), files.path);
  const names = (await readdir(files.path)).filter((name) => name.endsWith(".json")).sort();
  return Promise.all(
    names.map(async (name) => {
      const path = join(files.path, name);
      const record = await readJson(path);
      if (!isJsonObject(record) || idOf(record) !== basename(name, ".json")) throw new Error(`${path} must hold an object whose id is its file's name`);
      return record;
    }),
  );
}

/** Writes one record: its own file in a folder, or its place in the list (at the end if new). */
export async function writeRecord(files: CollectionFiles, record: JsonObject): Promise<void> {
  const id = idOf(record);
  if (!isSafeId(id)) throw new Error(`"${id}" can't be a record's id`);
  if (files.layout === "folder") return writeJson(join(files.path, `${id}.json`), record);
  const records = recordsOf(await readJson(files.path), files.path);
  const index = records.findIndex((existing) => idOf(existing) === id);
  return writeJson(files.path, index < 0 ? [...records, record] : records.map((existing, i) => (i === index ? record : existing)));
}

function recordsOf(value: Json, path: string): JsonObject[] {
  if (!Array.isArray(value) || !value.every((item) => isJsonObject(item) && idOf(item) !== "")) throw new Error(`${path} must hold a list of objects, each with an id`);
  return value.filter(isJsonObject);
}
