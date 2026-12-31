import type { Collection } from "../editor/schema.ts";
import { figureField } from "./wardrobe/figures.ts";

/** The id of the villagers' pages. */
export const VILLAGERS_ID = "villagers";

/**
 * Those who live in a camp without being in its band: who each is, how they look, and what they say when the player talks
 * to them. Where they stand is said with the place itself (the gathering places, the camp's buildings, the cemetery), so a
 * new one is added in code, with a place to stand.
 */
export const VILLAGERS: Collection = {
  id: VILLAGERS_ID,
  label: "Villagers",
  itemLabel: "villager",
  canAdd: false,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", hidden: true },
      { kind: "text", key: "name", label: "Name" },
      { kind: "text", key: "trade", label: "Trade" },
      { kind: "texts", key: "sayings", label: "What they say" },
      figureField(),
      { kind: "texts", key: "sayingsMeasuring", label: "What they say as they measure the living, where they do", advanced: true },
      { kind: "boolean", key: "lendsAHand", label: "Carries the dead and wounded when nobody in the band can", advanced: true },
      { kind: "group", key: "components", label: "What goes on between them and others in the camp", hidden: true, optional: true, fields: [] },
    ],
    blank: (_existing, name) => ({ id: name, name, trade: "", sayings: [] }),
  },
};
