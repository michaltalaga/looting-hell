import { uniqueId } from "../../editor/ids.ts";
import { asArray, idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { Json } from "../../editor/json.ts";
import type { Collection, ContentCheck, Option, RecordSchema } from "../../editor/schema.ts";

/** How a terrain's generator lays out a battlefield. Each is a generator of its own in the game. */
export const LAYOUTS: readonly Option[] = [
  { id: "open", label: "Open ground" },
  { id: "street", label: "Street with houses" },
  { id: "square", label: "Town square" },
  { id: "cave", label: "Cave" },
];

/** What the ground mostly is: pixel looks draw it so, with patches of others in it. */
export const SOILS: readonly Option[] = [
  { id: "grass", label: "Grass" },
  { id: "earth", label: "Bare earth" },
  { id: "rock", label: "Rock" },
  { id: "ash", label: "Ash and cinders" },
  { id: "brimstone", label: "Brimstone with lava cracks" },
  { id: "ice", label: "Ice and snow" },
  { id: "flesh", label: "Flesh" },
  { id: "flagstone", label: "Dark flagstones" },
  { id: "mire", label: "Blood-soaked mud" },
  { id: "marsh", label: "Marsh" },
  { id: "sand", label: "Burning sand" },
  { id: "blight", label: "Dead grass and mud" },
];

/** Where a generator puts the props of a rule. */
export const PLACES: readonly Option[] = [
  { id: "scatter", label: "Anywhere" },
  { id: "edges", label: "Round the edges" },
  { id: "rows", label: "In rows" },
  { id: "clusters", label: "In small groups" },
  { id: "across", label: "In a line across the middle, with ways through" },
];

const MAX_BOARD_METRES = 200;
const MAX_COUNT = 200;
const PERCENT = 100;

/** One rule of a terrain: how many of a prop, and where. */
const PROP_RULE: RecordSchema = {
  titleKey: "prop",
  fields: [
    { kind: "ref", key: "prop", label: "Prop", collection: "props" },
    { kind: "group", key: "count", label: "How many", fields: [{ kind: "number", key: "min", label: "At least", min: 0, max: MAX_COUNT }, { kind: "number", key: "max", label: "At most", min: 0, max: MAX_COUNT }] },
    { kind: "choice", key: "place", label: "Where", options: PLACES },
  ],
  // The name typed is taken as the prop's: "Barrel" names the prop barrel, or is picked again from the list.
  blank: (_existing, name) => ({ prop: uniqueId(name, []), count: { min: 1, max: 1 }, place: "scatter" }),
};

/**
 * A kind of battlefield, such as a street with houses or a cave: its size, ground, light and the props a
 * generator spreads over it. The game generates each battlefield from it.
 */
export const TERRAINS: Collection = {
  id: "terrains",
  label: "Terrain types",
  itemLabel: "terrain type",
  canAdd: true,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", readOnly: true },
      { kind: "text", key: "name", label: "Name" },
      { kind: "choice", key: "layout", label: "Layout", options: LAYOUTS },
      { kind: "group", key: "size", label: "Size (m)", fields: [{ kind: "number", key: "width", label: "Width", min: 1, max: MAX_BOARD_METRES }, { kind: "number", key: "depth", label: "Depth", min: 1, max: MAX_BOARD_METRES }] },
      { kind: "choice", key: "soil", label: "Ground", options: SOILS },
      { kind: "color", key: "ground", label: "Ground colour" },
      { kind: "group", key: "mood", label: "Light", fields: [{ kind: "color", key: "sky", label: "Sky" }, { kind: "color", key: "fog", label: "Fog" }, { kind: "number", key: "darkness", label: "Darkness (%)", min: 0, max: PERCENT }] },
      { kind: "list", key: "props", label: "Props", itemLabel: "prop rule", item: PROP_RULE },
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, layout: "open", size: { width: 30, depth: 30 }, soil: "earth", ground: "#4b3f2f", mood: { sky: "#2a1a16", fog: "#4a2a22", darkness: 40 }, props: [] }),
  },
};

const numberOr = (value: Json | undefined, fallback: number) => (typeof value === "number" ? value : fallback);

/** A terrain's rules must name props that exist, and ask for at least as many as at most. */
export const TERRAINS_CHECK: ContentCheck = {
  problems: (content) => {
    const props = new Set((content.get("props") ?? []).map(idOf));
    return (content.get("terrains") ?? []).flatMap((terrain) =>
      asArray(terrain["props"])
        .filter(isJsonObject)
        .flatMap((rule) => {
          const owner = `${textOf(terrain["name"], idOf(terrain))}: ${textOf(rule["prop"], "a rule")}`;
          const count = isJsonObject(rule["count"]) ? rule["count"] : {};
          return [
            ...(props.has(textOf(rule["prop"])) ? [] : [`${owner}: no such prop`]),
            ...(numberOr(count["min"], 0) > numberOr(count["max"], 0) ? [`${owner}: at least is more than at most`] : []),
          ];
        })
    );
  },
};
