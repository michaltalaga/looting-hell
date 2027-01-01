import type { Cover } from "../../../src/domain/model/battlefield.ts";
import type { LiquidForm, LiquidKind, PropKind } from "../../../src/domain/model/scenery.ts";
import { grimId, isGrimId } from "../../../src/presentation/battle/grimScenery.ts";
import { uniqueId } from "../../editor/ids.ts";
import type { JsonObject } from "../../editor/json.ts";
import { idOf, textOf } from "../../editor/json.ts";
import type { Collection, Field, Option } from "../../editor/schema.ts";
import { optionsOf } from "../../editor/schema.ts";
import { HOUSEHOLD } from "../loot.ts";
import { BLANK_SOURCE, PICTURE_DRAFTS, sourceFields, sourceOf } from "../sources/modelSource.ts";
import { isGrim } from "./grimShapes.ts";
import { PROP_SHAPES } from "./propShapes.ts";

/** What a prop is, which a terrain's generator may use to place it: houses in rows, trees scattered. */
export const PROP_KINDS: readonly (Option & { readonly plural: string })[] = Object.entries(
  {
    building: { label: "Building", plural: "Buildings" },
    furniture: { label: "Furniture", plural: "Furniture" },
    light: { label: "Light", plural: "Lights" },
    tree: { label: "Tree", plural: "Trees" },
    rock: { label: "Rock", plural: "Rocks" },
    wall: { label: "Wall or fence", plural: "Walls and fences" },
    other: { label: "Other", plural: "Other" },
  } satisfies Record<PropKind, Omit<Option, "id"> & { readonly plural: string }>,
).map(([id, named]) => ({ id, ...named }));

/** How much a prop shields a fighter behind it. */
export const COVER = optionsOf<Cover>({ none: "None", light: "Light", heavy: "Heavy" });

/** Sizes in metres, to the centimetre. */
const METRES = { min: 0.05, max: 100, step: 0.01 } as const;

const SIZE: Field = {
  kind: "group",
  key: "size",
  label: "Size (m)",
  beside: "made",
  fields: [
    { kind: "number", key: "width", label: "Width", ...METRES },
    { kind: "number", key: "depth", label: "Depth", ...METRES },
    { kind: "number", key: "height", label: "Height", ...METRES },
  ],
};

/** How far from the middle of a prop it may stand, in metres. */
const FOOTING_REACH = 20;

const GROUND: readonly Field[] = [
  { kind: "number", key: "width", label: "Width", ...METRES },
  { kind: "number", key: "depth", label: "Depth", ...METRES },
  { kind: "number", key: "right", label: "To the right", min: -FOOTING_REACH, max: FOOTING_REACH, step: METRES.step },
  { kind: "number", key: "front", label: "To the front", min: -FOOTING_REACH, max: FOOTING_REACH, step: METRES.step },
];

/** The ground a prop stands on, where fighters can walk under the rest of it. */
const FOOTING: Field = { kind: "group", key: "footing", label: "Stands on less than its size (m)", advanced: true, optional: true, fields: GROUND };

/** The same in several pieces, where fighters come through between them. */
const FEET: Field = {
  kind: "list",
  key: "feet",
  label: "Stands on several feet (m)",
  itemLabel: "foot",
  advanced: true,
  folded: true,
  layout: "rows",
  item: { titleKey: "width", fields: GROUND, blank: () => ({ width: 1, depth: 1, right: 0, front: 0 }) },
};

/** How far a fire may burn from the middle of its prop, and how wide it may be, in metres. */
const FIRE_REACH = 20;
const WIDEST_FIRE = 10;

/** Where fires burn on a prop, in the colour of its glow. */
const FIRES: Field = {
  kind: "list",
  key: "fires",
  label: "Fires",
  itemLabel: "fire",
  advanced: true,
  folded: true,
  layout: "rows",
  item: {
    titleKey: "width",
    fields: [
      { kind: "number", key: "right", label: "To the right (m)", min: -FIRE_REACH, max: FIRE_REACH, step: METRES.step },
      { kind: "number", key: "front", label: "To the front (m)", min: -FIRE_REACH, max: FIRE_REACH, step: METRES.step },
      { kind: "number", key: "height", label: "Above the ground (m)", min: 0, max: FIRE_REACH, step: METRES.step },
      { kind: "number", key: "width", label: "Width (m)", min: METRES.min, max: WIDEST_FIRE, step: METRES.step },
    ],
    blank: () => ({ right: 0, front: 0, height: 0, width: 0.5 }),
  },
};

/** How far from the middle of a prop something may lie on it, in metres. */
const REST_REACH = 5;

/** Where something put on a prop lies, such as whoever is in a bed. */
const REST: Field = {
  kind: "group",
  key: "rest",
  label: "Where something lies on it (m)",
  advanced: true,
  optional: true,
  fields: [
    { kind: "number", key: "right", label: "To the right", min: -REST_REACH, max: REST_REACH, step: METRES.step },
    { kind: "number", key: "front", label: "To the front", min: -REST_REACH, max: REST_REACH, step: METRES.step },
    { kind: "number", key: "height", label: "Above the ground", min: 0, max: REST_REACH, step: METRES.step },
  ],
};

/** What a liquid in a prop is, and how it lies there. */
const LIQUID_KINDS = optionsOf<LiquidKind>({ water: "Water", "dirty-water": "Dirty water", blood: "Blood", pitch: "Pitch" });
const LIQUID_FORMS = optionsOf<LiquidForm>({
  stream: "Stream, on into the next piece",
  spring: "Spring, where a stream begins",
  pool: "Pool on the ground",
  bowl: "Round, full to its rim",
  trough: "Square, full to its rim",
});

/** The liquids in a prop, which the game draws moving over its model. */
const LIQUIDS: Field = {
  kind: "list",
  key: "liquids",
  label: "Water, blood and pitch",
  itemLabel: "liquid",
  advanced: true,
  folded: true,
  layout: "rows",
  item: {
    titleKey: "kind",
    fields: [
      { kind: "choice", key: "kind", label: "What", options: LIQUID_KINDS },
      { kind: "choice", key: "form", label: "How it lies", options: LIQUID_FORMS },
      { kind: "number", key: "width", label: "Width (m)", ...METRES },
      { kind: "number", key: "depth", label: "Depth, front to back (m)", ...METRES },
      { kind: "number", key: "height", label: "Above the ground (m)", min: 0, max: METRES.max, step: METRES.step },
      { kind: "boolean", key: "boils", label: "Boils" },
    ],
    blank: () => ({ kind: "water", form: "pool", width: 2, depth: 2, height: 0, boils: false }),
  },
};

/** Whether a prop was made again as a grim one, full of detail, which ordinary 3D shows in its place, and pixel art where it says so (`grimInPixels`). */
const hasGrimTwin = (prop: JsonObject, props: readonly JsonObject[]): boolean => props.some((other) => idOf(other) === grimId(idOf(prop)));

/** Whether a prop is one of the grim ones itself, there never having been a plain one. */
export const isGrimOnItsOwn = (prop: JsonObject): boolean => isGrimId(idOf(prop)) || isGrim(textOf(prop["shape"]));

/** The parts of a house that fighters go into, which are props of their own; where its walls stand is given by its model. */
const HOUSE: Field = {
  kind: "group",
  key: "house",
  label: "A house to go into",
  hidden: true,
  optional: true,
  fields: [
    { kind: "ref", key: "top", label: "Its roof", collection: "props" },
    { kind: "ref", key: "door", label: "Its doors", collection: "props" },
  ],
};

/** What another prop has taken the place of: the doors of an older gate of Hell. */
const OUT_OF_DATE = ["fallen-door", "leant-door"];

/**
 * A thing that stands on a battlefield: a house, a barrel, a dead tree. Its size is what the rules
 * use (the footprint fighters walk round, the height that blocks sight), and its model is scaled to it:
 * a placeholder shape, an imported model, or one made by AI from a picture. Some have a second one, full of detail, which is a
 * prop of its own in the files, the grim twin; the editor shows both as this one. What its model is made from is kept
 * with that; what the game adds to it or reads of it, whichever model stands there, is under Advanced.
 */
export const PROPS: Collection = {
  id: "props",
  label: "Props",
  itemLabel: "prop",
  canAdd: true,
  made: {
    label: "3D model",
    madeFrom: (record) => {
      const what = sourceOf(record);
      return "from" in what ? { from: { ...what.from, size: record["size"] ?? null } } : what;
    },
  },
  madeElsewhere: (prop, props) => (prop["grimInPixels"] === true && hasGrimTwin(prop, props) ? { words: "How its grim model is made: ", on: grimId(idOf(prop)) } : null),
  putAway: (prop) => isGrimId(idOf(prop)) || OUT_OF_DATE.includes(idOf(prop)),
  drafts: PICTURE_DRAFTS,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", hidden: true },
      { kind: "text", key: "name", label: "Name" },
      { kind: "choice", key: "kind", label: "Kind", options: PROP_KINDS },
      ...sourceFields(PROP_SHAPES),
      SIZE,
      { kind: "choice", key: "cover", label: "Cover", options: COVER },
      { kind: "boolean", key: "blocksMovement", label: "Blocks movement" },
      FOOTING,
      FEET,
      { kind: "color", key: "glow", label: "Glow", optional: true, advanced: true },
      FIRES,
      LIQUIDS,
      REST,
      HOUSE,
      HOUSEHOLD,
      { kind: "ref", key: "lineStart", label: "In a line, begins with", collection: "props", none: "Nothing else", advanced: true },
      { kind: "boolean", key: "hasFront", label: "Has a front (faces the player)", advanced: true },
      { kind: "boolean", key: "grimInPixels", label: "Its grim model where all is grim", advanced: true },
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, kind: "other", ...BLANK_SOURCE, size: { width: 1, depth: 1, height: 1 }, cover: "none", blocksMovement: true, glow: null }),
  },
};
