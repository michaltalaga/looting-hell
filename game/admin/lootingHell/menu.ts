import type { FactoryGrid } from "../editor/grids.ts";
import type { MenuEntry } from "../editor/menu.ts";
import { FAMILIES } from "./fighters/drawn/bodyFamilies.ts";
import { FIGHTER_GRID } from "./fighters/fighterGrid.ts";
import { PROP_KINDS } from "./terrain/props.ts";
import { UI_COMPONENTS_ID } from "./uiKit/uiComponents.ts";
import { UI_KIT_GRID } from "./uiKit/uiKitGrid.ts";

/**
 * The editor's menu: the warbands, with what is made for all of them in bulk; the items their fighters
 * carry and what they can do; and the assets the game is built from, those seen most first. A new kind of
 * content gets its line here; until it has one, the editor lists it at the end.
 */
export function menuOf(camps: readonly FactoryGrid[]): readonly MenuEntry[] {
  return [
    {
      kind: "group",
      label: "Warbands",
      openAtFirst: true,
      entries: [
        { kind: "records", collection: "warbands", inline: true },
        { kind: "group", label: "All warbands", entries: [{ kind: "comparison", id: "fighter-types" }, ...[FIGHTER_GRID, UI_KIT_GRID, ...camps.map((grid) => grid.id)].map((id): MenuEntry => ({ kind: "grid", id }))] },
      ],
    },
    {
      kind: "group",
      label: "Items",
      entries: [
        { kind: "records", collection: "equipment", label: "Weapons", itemLabel: "weapon", only: { key: "weapon", has: true } },
        { kind: "records", collection: "equipment", label: "Gear", itemLabel: "piece of gear", only: { key: "weapon", has: false } },
        { kind: "records", collection: "abilities" },
      ],
    },
    {
      kind: "group",
      label: "Assets",
      entries: [
        { kind: "records", collection: "figures" },
        { kind: "records", collection: "terrains" },
        { kind: "records", collection: "props", by: { key: "kind", groups: PROP_KINDS.map(({ id, plural }) => ({ value: id, label: plural })) } },
        {
          kind: "group",
          label: "Fighter parts",
          entries: [
            { kind: "records", collection: "bodies" },
            { kind: "records", collection: FAMILIES },
            { kind: "records", collection: "garments" },
            { kind: "records", collection: "parts" },
          ],
        },
        { kind: "records", collection: UI_COMPONENTS_ID },
      ],
    },
  ];
}
