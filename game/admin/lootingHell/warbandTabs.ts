import type { PageTab } from "../editor/schema.ts";
import { UI_KIT_GRID } from "./uiKit/uiKitGrid.ts";
import { UI_LOOK } from "./uiKit/uiLook.ts";

/** The section of a warband's page that shows all its fighters side by side. */
export const LINEUP_SECTION = "Whole band in 3D";

/** A warband's page under its concept art, a thing to work on at a time: its fighters, all of them side by side, its interface, and what is seldom changed. */
export const WARBAND_TABS: readonly PageTab[] = [
  { label: "Fighters", fields: ["recruits", "startingRoster", "namePool"] },
  { label: "Whole band", sections: [LINEUP_SECTION] },
  { label: "UI kit", grids: [UI_KIT_GRID], fields: [UI_LOOK] },
  { label: "Details" },
];
