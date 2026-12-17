import type { FactoryGrid, GridItem } from "../../editor/grids.ts";
import { asArray, idOf, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot } from "../../editor/schema.ts";
import { ART_THEMES } from "../art/artThemes.ts";
import { UI_COMPONENTS_ID, uiComponentOf } from "./uiComponents.ts";

/** The grid of UI kits: one row per art theme, one column per UI component. */
export const UI_KIT_GRID = "ui-kits";

/**
 * The version of the steps that make a piece. Raise it when a step changes how pieces come out: every
 * piece made before then shows as out of date, to be made again.
 */
export const UI_KIT_RECIPE = 1;

/**
 * Each art theme's UI kit: every generic UI component drawn in the theme's style and colours. A cell
 * is made from the theme's concept art, style words, palette and seed, and the component's record,
 * so changing any of them, or the recipe, shows the piece as out of date.
 */
export const UI_KIT_GRID_OF: FactoryGrid = {
  id: UI_KIT_GRID,
  label: "UI kits",
  rowLabel: "Art theme",
  columnLabel: "UI component",
  rows: (content) => itemsOf(content, ART_THEMES),
  columns: (content) => itemsOf(content, UI_COMPONENTS_ID),
  cellFrom(content, rowId, columnId) {
    const theme = recordOf(content, ART_THEMES, rowId);
    const component = recordOf(content, UI_COMPONENTS_ID, columnId);
    if (!theme || !component) return { cannot: "No such art theme or component" };
    const palette = asArray(theme["palette"]);
    if (palette.length < 2) return { cannot: "Give the art theme a palette first" };
    try {
      uiComponentOf(component);
    } catch (error) {
      return { cannot: error instanceof Error ? error.message : String(error) };
    }
    const { name: _name, ...made } = component;
    const style = { conceptArt: theme["conceptArt"] ?? null, styleWords: theme["styleWords"] ?? [], palette, seed: theme["seed"] ?? 0 };
    return { from: { recipe: UI_KIT_RECIPE, theme: style, component: made } };
  },
};

function itemsOf(content: ContentSnapshot, collection: string): readonly GridItem[] {
  return (content.get(collection) ?? []).map((record) => ({ id: idOf(record), label: textOf(record["name"], idOf(record)) }));
}

function recordOf(content: ContentSnapshot, collection: string, id: string): JsonObject | undefined {
  return (content.get(collection) ?? []).find((record) => idOf(record) === id);
}
