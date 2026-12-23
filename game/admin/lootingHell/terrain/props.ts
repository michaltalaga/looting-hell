import { uniqueId } from "../../editor/ids.ts";
import { idOf } from "../../editor/json.ts";
import type { Collection, Field, Option } from "../../editor/schema.ts";
import { BLANK_SOURCE, PICTURE_DRAFTS, sourceFields, sourceOf } from "../sources/modelSource.ts";
import { PROP_SHAPES } from "./propShapes.ts";

/** What a prop is, which a terrain's generator may use to place it: houses in rows, trees scattered. */
export const PROP_KINDS: readonly Option[] = [
  { id: "building", label: "Building" },
  { id: "furniture", label: "Furniture" },
  { id: "light", label: "Light" },
  { id: "tree", label: "Tree" },
  { id: "rock", label: "Rock" },
  { id: "wall", label: "Wall or fence" },
  { id: "other", label: "Other" },
];

/** How much a prop shields a fighter behind it. */
export const COVER: readonly Option[] = [
  { id: "none", label: "None" },
  { id: "light", label: "Light" },
  { id: "heavy", label: "Heavy" },
];

/** Sizes in metres, to the centimetre. */
const METRES = { min: 0.05, max: 100, step: 0.01 } as const;

const SIZE: Field = {
  kind: "group",
  key: "size",
  label: "Size (m)",
  fields: [
    { kind: "number", key: "width", label: "Width", ...METRES },
    { kind: "number", key: "depth", label: "Depth", ...METRES },
    { kind: "number", key: "height", label: "Height", ...METRES },
  ],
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

/**
 * A thing that stands on a battlefield: a house, a barrel, a dead tree. Its size is what the rules
 * use (the footprint fighters walk round, the height that blocks sight), and its model is scaled to it:
 * a placeholder shape, an imported model, or one made by AI from a picture.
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
  drafts: PICTURE_DRAFTS,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", readOnly: true },
      { kind: "text", key: "name", label: "Name" },
      { kind: "choice", key: "kind", label: "Kind", options: PROP_KINDS },
      ...sourceFields(PROP_SHAPES),
      SIZE,
      { kind: "choice", key: "cover", label: "Cover", options: COVER },
      { kind: "boolean", key: "blocksMovement", label: "Blocks movement" },
      { kind: "color", key: "glow", label: "Glow", optional: true },
      { kind: "boolean", key: "hasFront", label: "Has a front (faces the player)", advanced: true },
      FIRES,
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, kind: "other", ...BLANK_SOURCE, size: { width: 1, depth: 1, height: 1 }, cover: "none", blocksMovement: true, glow: null }),
  },
};
