import { readFile } from "node:fs/promises";
import { isJsonObject } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";

/** A JSON file's object, or an empty one when the file isn't there or holds no object. */
export async function readJsonObject(path: string): Promise<JsonObject> {
  try {
    const value = JSON.parse(await readFile(path, "utf8")) as Json;
    return isJsonObject(value) ? value : {};
  } catch {
    return {};
  }
}
