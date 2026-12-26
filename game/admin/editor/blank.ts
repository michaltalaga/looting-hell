import type { Json, JsonObject } from "./json.ts";
import type { Field, GroupField } from "./schema.ts";

/** A group with every value at its plainest: numbers at nothing, or as near to it as they may be, the first of a choice, empty words and lists. */
export function blankGroup(field: GroupField): JsonObject {
  return Object.fromEntries(field.fields.map((inner) => [inner.key, blankValue(inner)]));
}

/** A field's plainest value, for a record that has none there yet. */
export function blankValue(field: Field): Json {
  switch (field.kind) {
    case "number":
      return Math.min(Math.max(0, field.min), field.max);
    case "boolean":
      return false;
    case "text":
      return "";
    case "choice":
      return field.options[0]?.id ?? "";
    case "group":
      return blankGroup(field);
    case "refs":
    case "texts":
    case "colors":
    case "list":
      return [];
    default:
      return null;
  }
}
