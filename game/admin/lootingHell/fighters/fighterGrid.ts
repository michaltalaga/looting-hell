import type { FactoryGrid, GridItem } from "../../editor/grids.ts";
import { asArray, idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot } from "../../editor/schema.ts";
import { ART_THEMES } from "../art/artThemes.ts";
import { bodySpec } from "../looks/bodies.ts";
import { garmentPattern } from "../looks/garments.ts";

/** The grid of fighters: one row per warband, one column per fighter type. */
export const FIGHTER_GRID = "fighters";

/**
 * The version of the steps that make a fighter. Raise it when a step changes how fighters come out:
 * every fighter made before then shows as out of date, to be made again.
 */
export const FIGHTER_RECIPE = 2;

/**
 * Each warband's fighters, made in its art theme from its fighter types' looks, shown on the warband's
 * page and in each fighter type there. A cell is made from
 * the theme, the warband's words about itself, the fighter type's name and look, its body and its garment, so
 * changing any of them, or the recipe, shows the fighter as out of date. Fighter types are listed by
 * id across all warbands, so a type two warbands share is one column.
 */
export const FIGHTER_GRID_OF: FactoryGrid = {
  id: FIGHTER_GRID,
  label: "Fighters",
  rowLabel: "Warband",
  columnLabel: "Fighter type",
  rowsOnRecords: { collection: "warbands", label: "Fighters" },
  cellsOnItems: { list: "recruits", label: "Look" },
  cellModels: true,
  rows: (content) => (content.get("warbands") ?? []).map((warband) => ({ id: idOf(warband), label: textOf(warband["name"], idOf(warband)) })),
  columns: fighterTypes,
  cellFrom(content, rowId, columnId) {
    const warband = recordOf(content, "warbands", rowId);
    const fighter = warband ? recruitsOf(warband).find((recruit) => idOf(recruit) === columnId) : undefined;
    if (!warband) return { cannot: "No such warband" };
    if (!fighter) return null;
    const theme = recordOf(content, ART_THEMES, textOf(warband["artTheme"]));
    if (!theme) return { cannot: "Pick the warband's art style first: its fighters are drawn in it." };
    const look = isJsonObject(fighter["look"]) ? fighter["look"] : {};
    const body = recordOf(content, "bodies", textOf(look["body"]));
    if (!body) return { cannot: "Give the fighter type a body first" };
    const garment = recordOf(content, "garments", textOf(look["garment"]));
    if (!garment) return { cannot: "Give the fighter type a garment first: its clothes are sewn from it." };
    let pattern: JsonObject;
    try {
      pattern = garmentPattern(garment);
    } catch (error) {
      return { cannot: error instanceof Error ? error.message : String(error) };
    }
    const style = { styleWords: theme["styleWords"] ?? [], palette: theme["palette"] ?? [], seed: theme["seed"] ?? 0 };
    return {
      from: {
        recipe: FIGHTER_RECIPE,
        theme: style,
        warband: { name: warband["name"] ?? null, tagline: warband["tagline"] ?? null },
        fighter: { name: fighter["name"] ?? null, look },
        body: { name: body["name"] ?? null, spec: bodySpec(body) },
        garment: { name: garment["name"] ?? null, pattern },
      },
    };
  },
};

function fighterTypes(content: ContentSnapshot): readonly GridItem[] {
  const seen = new Map<string, string>();
  for (const warband of content.get("warbands") ?? []) for (const recruit of recruitsOf(warband)) if (!seen.has(idOf(recruit))) seen.set(idOf(recruit), textOf(recruit["name"], idOf(recruit)));
  return [...seen].map(([id, label]) => ({ id, label }));
}

function recruitsOf(warband: JsonObject): JsonObject[] {
  return asArray(warband["recruits"]).filter(isJsonObject);
}

function recordOf(content: ContentSnapshot, collection: string, id: string): JsonObject | undefined {
  return id ? (content.get(collection) ?? []).find((record) => idOf(record) === id) : undefined;
}
