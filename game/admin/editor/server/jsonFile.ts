import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { isJsonObject } from "../json.ts";
import type { Json, JsonObject } from "../json.ts";
import { messageOf } from "../messageOf.ts";

export async function readJson(path: string): Promise<Json> {
  const text = await readFile(path, "utf8");
  try {
    return JSON.parse(text) as Json;
  } catch (error) {
    throw new Error(`${path} isn't valid JSON: ${messageOf(error)}`);
  }
}

/** A JSON file's object, or an empty one when the file isn't there. A file that holds anything else, such as a merge's conflict, is an error: taken for empty, it would be written over. */
export async function readJsonObject(path: string): Promise<JsonObject> {
  let value: Json;
  try {
    value = await readJson(path);
  } catch (error) {
    if (isMissing(error)) return {};
    throw error;
  }
  if (!isJsonObject(value)) throw new Error(`${path} must hold an object`);
  return value;
}

/** Two spaces and a final newline, as the formatter keeps JSON, so a save changes only what was edited. Written whole, then moved into place. */
export async function writeJson(path: string, value: Json): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.saving`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`);
  await rename(temporary, path);
}

/** Each file being noted in, by its path: one note at a time, since jobs may end together. */
const noting = new Map<string, Promise<void>>();

/** Notes one entry in a JSON file's object, beside those there already, sorted by key. */
export async function noteInJson(path: string, key: string, value: Json): Promise<void> {
  const noted = (noting.get(path) ?? Promise.resolve()).then(async () => {
    const entries = Object.entries({ ...(await readJsonObject(path)), [key]: value });
    await writeJson(path, Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b))));
  });
  noting.set(path, noted.catch(() => undefined));
  await noted;
}

function isMissing(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
