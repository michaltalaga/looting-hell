import type { FactoryGrid, GridItem } from "../../editor/grids.ts";
import { asArray, idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot } from "../../editor/schema.ts";
import { artOf } from "../art/warbandArt.ts";
import { recordOf } from "./fighterDesign.ts";
import type { FighterDesign } from "./fighterDesign.ts";

/** The grid of fighters: one row per warband, one column per fighter type. */
export const FIGHTER_GRID = "fighters";

/**
 * Each warband's fighters, shown on the warband's page and in each fighter type there, made the way the
 * design given says, from the warband's art and the fighter type. The design's recipe goes into what
 * each is made from, so the local server knows which steps make it, and fighters made another way show out
 * of date. Fighter types are listed by id across all warbands, so a type two warbands share is one column.
 */
export function fighterGrid(design: FighterDesign): FactoryGrid {
  return {
    id: FIGHTER_GRID,
    label: "Fighters",
    rowLabel: "Warband",
    columnLabel: "Fighter type",
    rowsOnRecords: { collection: "warbands", label: "Fighters" },
    cellsOnItems: { list: "recruits", label: "Look" },
    cellModels: true,
    notes: design.notes === true,
    rows: (content) => (content.get("warbands") ?? []).map((warband) => ({ id: idOf(warband), label: textOf(warband["name"], idOf(warband)) })),
    columns: fighterTypes,
    cellFrom(content, rowId, columnId) {
      const warband = recordOf(content, "warbands", rowId);
      const fighter = warband ? recruitsOf(warband).find((recruit) => idOf(recruit) === columnId) : undefined;
      if (!warband) return { cannot: "No such warband" };
      if (!fighter) return null;
      const art = artOf(warband);
      if (asArray(art["palette"]).length === 0) return { cannot: "Give the warband its concept art first: its fighters take its colours." };
      const wanted = design.fighterFrom({ warband, fighter, art }, content);
      return "cannot" in wanted ? wanted : { from: { recipe: design.recipe, ...wanted.from } };
    },
  };
}

function fighterTypes(content: ContentSnapshot): readonly GridItem[] {
  const seen = new Map<string, string>();
  for (const warband of content.get("warbands") ?? []) for (const recruit of recruitsOf(warband)) if (!seen.has(idOf(recruit))) seen.set(idOf(recruit), textOf(recruit["name"], idOf(recruit)));
  return [...seen].map(([id, label]) => ({ id, label }));
}

function recruitsOf(warband: JsonObject): JsonObject[] {
  return asArray(warband["recruits"]).filter(isJsonObject);
}
