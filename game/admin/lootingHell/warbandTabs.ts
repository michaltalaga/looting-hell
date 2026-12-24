import type { FactoryGrid } from "../editor/grids.ts";
import type { PageTab } from "../editor/schema.ts";
import { FIGHTER_GRID } from "./fighters/fighterGrid.ts";
import { UI_KIT_GRID } from "./uiKit/uiKitGrid.ts";

/** The section of a warband's page that shows all its fighters side by side. */
export const LINEUP_SECTION = "Whole band in 3D";

/** A warband's page under its concept art, a thing to work on at a time: its fighters, its camp, its interface, and what is seldom changed. */
export function warbandTabs(camps: readonly FactoryGrid[]): PageTab[] {
  return [
    { label: "Fighters", fields: ["recruits", "startingRoster", "namePool"], grids: [FIGHTER_GRID], sections: [LINEUP_SECTION] },
    { label: "Camp", fields: ["campLook", "campClutter"], grids: camps.map((grid) => grid.id) },
    { label: "UI kit", grids: [UI_KIT_GRID] },
    { label: "Details" },
  ];
}
