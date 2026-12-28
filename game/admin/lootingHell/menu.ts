import { idOf } from "../editor/json.ts";
import type { MenuEntry } from "../editor/menu.ts";
import { CAMP_KINDS, CAMP_MODELS } from "./campModels.ts";
import { INJURIES_ID } from "./injuries.ts";
import { LOOT_ID } from "./loot.ts";
import { MODELS } from "./models.ts";
import { SOUND_KINDS, SOUNDS } from "./sounds/sounds.ts";
import { isInFullQuality, PROP_KINDS } from "./terrain/props.ts";
import { UI_COMPONENTS_ID } from "./uiKit/uiComponents.ts";
import { UI_KIT_GRID } from "./uiKit/uiKitGrid.ts";
import { VILLAGERS_ID } from "./villagers.ts";
import { isInWardrobe } from "./wardrobe/figure.ts";

/** Where models wait that were made simple, for pixel art, and not in full quality yet. */
const NOT_YET = "Not in full quality yet";

/**
 * The editor's menu: the warbands, with what is made for all of them in bulk and who else lives in their camps; the items their fighters
 * carry, what they can do and what they bring home; and the assets the game is built from, those seen most first, each thing
 * once, those in full quality before the rest. A new kind of content gets its line here; until it has one,
 * the editor lists it at the end.
 */
export const MENU: readonly MenuEntry[] = [
  {
    kind: "group",
    label: "Warbands",
    openAtFirst: true,
    entries: [
      { kind: "records", collection: "warbands", inline: true },
      { kind: "group", label: "All warbands", entries: [{ kind: "comparison", id: "fighter-types" }, { kind: "grid", id: UI_KIT_GRID }] },
      { kind: "records", collection: VILLAGERS_ID, detail: "trade" },
    ],
  },
  {
    kind: "group",
    label: "Items",
    entries: [
      { kind: "records", collection: "equipment", label: "Weapons", itemLabel: "weapon", only: { key: "weapon", has: true } },
      { kind: "records", collection: "equipment", label: "Gear", itemLabel: "piece of gear", only: { key: "weapon", has: false } },
      { kind: "records", collection: "abilities" },
      { kind: "records", collection: LOOT_ID },
    ],
  },
  {
    kind: "group",
    label: "Assets",
    entries: [
      { kind: "records", collection: MODELS.id },
      { kind: "records", collection: INJURIES_ID },
      { kind: "records", collection: "parts", later: { label: NOT_YET, holds: (part) => !isInWardrobe(idOf(part)) } },
      { kind: "records", collection: "terrains" },
      { kind: "records", collection: "props", by: { key: "kind", groups: PROP_KINDS.map(({ id, plural }) => ({ value: id, label: plural })) }, later: { label: NOT_YET, holds: (prop, props) => !isInFullQuality(prop, props) } },
      { kind: "records", collection: CAMP_MODELS.id, by: { key: "kind", groups: CAMP_KINDS.map(({ id, label }) => ({ value: id, label })) } },
      { kind: "records", collection: SOUNDS.id, by: { key: "kind", groups: SOUND_KINDS } },
      { kind: "records", collection: UI_COMPONENTS_ID },
    ],
  },
];
