import { readFileSync } from "node:fs";

/** Where in a GLB how long its description of itself is stands, where that begins, and how much further its numbers do. */
const [LENGTH_AT, SAID_AT, BETWEEN] = [12, 20, 8];

/** What a model's file says it holds, of which `Said` is the part looked at, and the numbers it holds. */
export function modelFile<Said extends object>(path: string): Said & { readonly numbers: Buffer } {
  const file = readFileSync(path);
  const end = SAID_AT + file.readUInt32LE(LENGTH_AT);
  return { ...(JSON.parse(file.toString("utf8", SAID_AT, end)) as Said), numbers: file.subarray(end + BETWEEN) };
}
