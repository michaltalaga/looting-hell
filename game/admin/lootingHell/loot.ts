import type { Bulk } from "../../src/domain/model/loot.ts";
import { uniqueId } from "../editor/ids.ts";
import { idOf, isJsonObject } from "../editor/json.ts";
import type { JsonObject } from "../editor/json.ts";
import { optionsOf } from "../editor/schema.ts";
import type { Collection, Field, RecordSchema } from "../editor/schema.ts";

export const LOOT_ID = "loot";

const DEAREST = 1000;
const MOST_THINGS = 20;
const MOST_COINS = 2000;

/** Whether a kind of loot may lie about in a battle, to be carried out of it: a relic is won by a mission of its own. */
const canBeCarried = (loot: JsonObject): boolean => isJsonObject(loot["carried"]) && loot["kept"] !== true;

/** A number from the least to the most, side by side. */
const range = (key: string, label: string, most: number): Extract<Field, { kind: "group" }> => ({
  kind: "group",
  key,
  label,
  fields: [{ kind: "number", key: "min", label: "At least", min: 0, max: most }, { kind: "number", key: "max", label: "At most", min: 0, max: most }],
});

/** What a warband carries out of Hell and sells: what it fetches, what it looks like and how much of whoever carries it it takes. */
export const LOOT: Collection = {
  id: LOOT_ID,
  label: "Loot",
  itemLabel: "piece of loot",
  canAdd: true,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", hidden: true },
      { kind: "text", key: "name", label: "Name" },
      // Coin is what everything else is counted in, and there is one kind of it.
      { kind: "text", key: "kind", label: "Kind", hidden: true },
      { kind: "number", key: "price", label: "Sells for", min: 0, max: DEAREST, shownWhen: { key: "kind", is: ["item"] } },
      { kind: "boolean", key: "kept", label: "A relic: the band keeps it, and never sells it", shownWhen: { key: "kind", is: ["item"] } },
      // What somebody in the camp asks for is set where they are: in growth.json.
      { kind: "boolean", key: "forCamp", label: "For the camp: somebody there builds with it", hidden: true },
      { kind: "text", key: "story", label: "Its story", long: true, hint: "Told at a click on it in the Reliquary.", shownWhen: { key: "kept" } },
      // What it is of a permit: the guards who ask for that one, and the notice of it, are the game's own.
      { kind: "group", key: "permit", label: "Of a permit", hidden: true, optional: true, fields: [{ kind: "text", key: "id", label: "Which" }, { kind: "text", key: "as", label: "What it is of it" }] },
      {
        kind: "group",
        key: "carried",
        label: "Found in battles",
        optional: true,
        fields: [
          { kind: "choice", key: "bulk", label: "Size", options: optionsOf<Bulk>({ pocket: "Small: three go in the backpack", hands: "Large: takes both hands" }) },
          { kind: "ref", key: "prop", label: "Looks like", collection: "props", opens: true },
          { kind: "text", key: "name", label: "In a sentence", hint: 'With its article, such as "the painting".' },
        ],
      },
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, kind: "item", price: 50, carried: { bulk: "pocket", prop: "silver-chalice", name: `the ${name.toLowerCase()}` } }),
  },
};

const GOODS: RecordSchema = {
  titleKey: "loot",
  fields: [
    { kind: "ref", key: "loot", label: "What", collection: LOOT_ID, offers: canBeCarried },
    { kind: "number", key: "weight", label: "How likely, beside the others", min: 1, max: 100 },
    { ...range("amount", "How many coins", MOST_COINS), optional: true },
  ],
  blank: () => ({ loot: "", weight: 1 }),
};

/** What whoever lives in a house owns, and so may be taken out of it. */
export const HOUSEHOLD: Field = {
  kind: "group",
  key: "household",
  label: "What is there to take",
  optional: true,
  shownWhen: { key: "house" },
  fields: [range("count", "How many things", MOST_THINGS), { kind: "list", key: "goods", label: "Which", itemLabel: "thing", layout: "rows", item: GOODS }],
};
