import { isJsonObject } from "../json.ts";
import type { Path } from "../paths.ts";
import type { Field, GroupField, Place } from "../schema.ts";
import { recordOf, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";

/** Where some fields are: the object at the path, and what their conditions look at, as they stand now. */
export function placeAt(target: EditTarget, path: Path, fields: readonly Field[]): Place {
  const holder = valueAt(target, path);
  const whole = target.within ? valueAt(target, target.within.path) : recordOf(target);
  return { holder: isJsonObject(holder) ? holder : undefined, fields, record: isJsonObject(whole) ? whole : undefined };
}

/** Edits within a group that stands apart from the rest of its record: what its fields' conditions look at is in it. */
export function apart({ fields, keptBeside }: GroupField, target: EditTarget, path: Path): EditTarget {
  return { ...target, within: { path, fields, keptBeside } };
}
