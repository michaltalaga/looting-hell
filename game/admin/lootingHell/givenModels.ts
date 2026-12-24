import type { JsonObject } from "../editor/json.ts";
import type { Collection } from "../editor/schema.ts";

/** Models the game's own code or the pipeline lists, shown in the editor to be looked at: a page each, with nothing on it to change. */
export function givenModels({ id, label, itemLabel, given }: Pick<Collection, "id" | "label" | "itemLabel"> & { readonly given: readonly JsonObject[] }): Collection {
  return { id, label, itemLabel, given, canAdd: false, schema: { titleKey: "name", fields: [], blank: (_existing, name) => ({ id: name, name }) } };
}
