import type { FactoryGrid, GridItem } from "../../editor/grids.ts";
import { asArray, idOf, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot } from "../../editor/schema.ts";
import { artOf } from "../art/warbandArt.ts";
import { UI_COMPONENTS_ID, uiComponentOf } from "./uiComponents.ts";

/** The grid of UI kits: one row per warband, one column per UI component. */
export const UI_KIT_GRID = "ui-kits";

const WARBANDS = "warbands";

/**
 * The version of the steps that make a piece. Raise it when a step changes how pieces come out: every
 * piece made before then shows as out of date, to be made again.
 */
export const UI_KIT_RECIPE = 1;

/**
 * Each warband's UI kit: every generic UI component drawn in the style and colours of the warband's art,
 * shown on the warband's page. A piece is made from the warband's concept art, style words, palette and
 * seed, and the component's record, so changing any of them or the recipe shows the piece as out of
 * date; it is used as it is until it is made again.
 */
export const UI_KIT_GRID_OF: FactoryGrid = {
  id: UI_KIT_GRID,
  label: "UI kits",
  rowLabel: "Warband",
  columnLabel: "UI component",
  rowsOnRecords: { collection: WARBANDS, label: "UI kit" },
  // AI draws the pieces, so a note on what isn't right steers a piece's tries, or the whole kit made again.
  notes: true,
  rows: (content) => itemsOf(content, WARBANDS),
  columns: (content) => itemsOf(content, UI_COMPONENTS_ID),
  cellFrom(content, rowId, columnId) {
    const warband = recordOf(content, WARBANDS, rowId);
    const component = recordOf(content, UI_COMPONENTS_ID, columnId);
    if (!warband || !component) return { cannot: "No such warband or component" };
    const style = artOf(warband);
    if (asArray(style["palette"]).length < 2) return { cannot: "Give the warband its concept art first: its kit is drawn in its style and colours." };
    try {
      uiComponentOf(component);
    } catch (error) {
      return { cannot: error instanceof Error ? error.message : String(error) };
    }
    const { name: _name, ...made } = component;
    return { from: { recipe: UI_KIT_RECIPE, theme: style, component: made } };
  },
};

function itemsOf(content: ContentSnapshot, collection: string): readonly GridItem[] {
  return (content.get(collection) ?? []).map((record) => ({ id: idOf(record), label: textOf(record["name"], idOf(record)) }));
}

function recordOf(content: ContentSnapshot, collection: string, id: string): JsonObject | undefined {
  return (content.get(collection) ?? []).find((record) => idOf(record) === id);
}
