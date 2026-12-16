import { isJsonObject } from "./json.ts";
import type { Json, JsonObject } from "./json.ts";

/** Where a value sits inside a record: keys into objects, indexes into lists. */
export type Path = readonly (string | number)[];

export function getAt(value: Json | undefined, path: Path): Json | undefined {
  let current = value;
  for (const step of path) {
    if (typeof step === "number") current = Array.isArray(current) ? current[step] : undefined;
    else current = isJsonObject(current) ? current[step] : undefined;
  }
  return current;
}

/** A copy of the value with the one at the path replaced, every other part shared. Missing objects on the way are made. */
export function setAt(value: Json | undefined, path: Path, next: Json): Json {
  const [step, ...rest] = path;
  if (step === undefined) return next;
  if (typeof step === "number") {
    const list = Array.isArray(value) ? [...value] : [];
    list[step] = setAt(list[step], rest, next);
    return list;
  }
  const object: JsonObject = isJsonObject(value) ? value : {};
  return { ...object, [step]: setAt(object[step], rest, next) };
}

/** A copy of the record with the value at the path replaced. */
export function setInRecord(record: JsonObject, path: Path, next: Json): JsonObject {
  const updated = setAt(record, path, next);
  if (!isJsonObject(updated)) throw new TypeError("A record must stay an object");
  return updated;
}
