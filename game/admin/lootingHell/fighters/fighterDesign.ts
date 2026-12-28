import type { FactoryGrid } from "../../editor/grids.ts";
import { idOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { Collection, ContentSnapshot, Field } from "../../editor/schema.ts";

/** A fighter type as its warband has it, with the art the warband is drawn in (`artOf`). */
export interface FighterOfWarband {
  readonly warband: JsonObject;
  readonly fighter: JsonObject;
  readonly art: JsonObject;
}

/**
 * A way of making fighters, which Generate uses: the composition root picks one, and swapping it is the only
 * change needed to make fighters another way. It says what each fighter is made from; steps on the local
 * server, found by its recipe, make it. Whatever it reads goes into what the fighter is made from, so a
 * change to any of it shows the fighter out of date.
 */
export interface FighterDesign {
  /** Names this way of making fighters and its version, as in `kit-quaternius/1`: fighters made by another show out of date. */
  readonly recipe: string;
  /** Fields a fighter type needs for it, beside its look, such as the pieces of a kit it wears. */
  readonly fighterFields: readonly Field[];
  /** A new fighter type's values for those fields. */
  readonly blank: JsonObject;
  /** Content of its own it is made from, beside the fighter types, such as the bodies its fighters are drawn over. */
  readonly collections?: readonly Collection[];
  /** Where a note on what isn't right steers how its fighters are made, as it would where AI draws them: an example of one. Without it, a try only varies the fighter. */
  readonly notes?: FactoryGrid["notes"];
  /** What the fighter is made from, or why it can't be made yet, as a few words saying what to do first. */
  fighterFrom(fighter: FighterOfWarband, content: ContentSnapshot): { readonly from: JsonObject } | { readonly cannot: string };
}

/** The record of a collection with this id, if there is one. */
export function recordOf(content: ContentSnapshot, collection: string, id: string): JsonObject | undefined {
  return id ? (content.get(collection) ?? []).find((record) => idOf(record) === id) : undefined;
}
