import type { LayoutName, PlacementName } from "../../../src/composition/battlefieldProviders.ts";
import type { Mood, Soil } from "../../../src/domain/model/scenery.ts";
import { uniqueId } from "../../editor/ids.ts";
import { idOf } from "../../editor/json.ts";
import type { Collection, RecordSchema } from "../../editor/schema.ts";
import { optionsOf } from "../../editor/schema.ts";
import { PLACE_SOUND } from "../sounds/sounds.ts";

/** How a terrain's generator lays out a battlefield. Each is a generator of its own in the game. */
export const LAYOUTS = optionsOf<LayoutName>({ open: "Open ground", street: "Street with houses", square: "Town square", cave: "Cave", approach: "Road up to a gate" });

/** What the ground mostly is: pixel looks draw it so, with patches of others in it. */
export const SOILS = optionsOf<Soil>({
  grass: "Grass",
  earth: "Bare earth",
  rock: "Rock",
  ash: "Ash and cinders",
  brimstone: "Brimstone with lava cracks",
  ice: "Ice and snow",
  flesh: "Flesh",
  flagstone: "Dark flagstones",
  mire: "Blood-soaked mud",
  marsh: "Marsh",
  sand: "Burning sand",
  blight: "Dead grass and mud",
});

/** Where a generator puts the props of a rule. */
export const PLACES = optionsOf<PlacementName>({
  scatter: "Anywhere",
  edges: "Round the edges",
  rows: "In rows",
  clusters: "In small groups",
  across: "In a line across the middle, with ways through",
  "far-side": "At the far side, facing whoever comes in",
});

/** What lies beyond a battlefield's edge. */
const SURROUNDINGS = optionsOf<NonNullable<Mood["around"]>>({ hell: "Hell's smoke and fires", night: "Night, on earth" });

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
  blank: (_existing, prop) => ({ prop, count: { min: 1, max: 1 }, place: "scatter" }),
};

/**
 * A kind of battlefield, such as a street with houses or a cave: its size, ground, light and the props a
 * generator spreads over it. The game generates each battlefield from it.
 */
export const TERRAINS: Collection = {
  id: "terrains",
  label: "Battlefields",
  itemLabel: "battlefield",
  canAdd: true,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", hidden: true },
      { kind: "text", key: "name", label: "Name" },
      { kind: "choice", key: "layout", label: "Layout", options: LAYOUTS },
      { kind: "group", key: "size", label: "Own size, which the props are counted for (m)", advanced: true, fields: [{ kind: "number", key: "width", label: "Width", min: 1, max: MAX_BOARD_METRES }, { kind: "number", key: "depth", label: "Depth", min: 1, max: MAX_BOARD_METRES }] },
      { kind: "choice", key: "soil", label: "Ground", options: SOILS },
      PLACE_SOUND,
      { kind: "color", key: "ground", label: "Ground colour", advanced: true },
      { kind: "group", key: "mood", label: "Light", advanced: true, fields: [{ kind: "color", key: "sky", label: "Sky" }, { kind: "color", key: "fog", label: "Fog" }, { kind: "number", key: "darkness", label: "Darkness (%)", min: 0, max: PERCENT }, { kind: "choice", key: "around", label: "Round it", options: SURROUNDINGS, unset: "hell" }] },
      // What stands in the same places every time, and where it is first looked at from: measured against the models, in the file.
      { kind: "group", key: "firstSight", label: "Where it is first looked at from", hidden: true, optional: true, fields: [] },
      { kind: "group", key: "fixed", label: "What is the same every time", hidden: true, optional: true, fields: [] },
      { kind: "list", key: "props", label: "Props", itemLabel: "prop", item: PROP_RULE, layout: "rows" },
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, layout: "open", size: { width: 36, depth: 36 }, soil: "earth", ground: "#4b3f2f", mood: { sky: "#2a1a16", fog: "#4a2a22", darkness: 40 }, props: [] }),
  },
};
