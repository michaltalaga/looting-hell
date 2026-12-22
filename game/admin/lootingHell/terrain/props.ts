import { uniqueId } from "../../editor/ids.ts";
import { idOf } from "../../editor/json.ts";
import type { Collection, Field, Option } from "../../editor/schema.ts";
import { BLANK_SOURCE, PICTURE_DRAFTS, sourceFields, sourceOf } from "../sources/modelSource.ts";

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

/**
 * The placeholder shapes the pipeline's props.py makes, at the prop's size, until made or imported
 * models replace them. A new one is a builder there and a line here.
 */
export const PROP_SHAPES: readonly Option[] = [
  { id: "house", label: "House" },
  { id: "tall_house", label: "Tall house" },
  { id: "barrel", label: "Barrel" },
  { id: "crate", label: "Crate" },
  { id: "chair", label: "Chair" },
  { id: "table", label: "Table" },
  { id: "lamp_post", label: "Lamp post" },
  { id: "brazier", label: "Brazier" },
  { id: "dead_tree", label: "Dead tree" },
  { id: "rock", label: "Rock" },
  { id: "cliff", label: "Cliff" },
  { id: "stalagmite", label: "Stalagmite" },
  { id: "wall", label: "Wall" },
  { id: "fence", label: "Fence" },
  { id: "pine", label: "Pine" },
  { id: "broad_tree", label: "Broad tree" },
  { id: "bush", label: "Bush" },
  { id: "stump", label: "Stump" },
  { id: "cottage", label: "Cottage" },
  { id: "ruin", label: "Burnt ruin" },
  { id: "well", label: "Well" },
  { id: "cart", label: "Cart" },
  { id: "haystack", label: "Haystack" },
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
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, kind: "other", ...BLANK_SOURCE, size: { width: 1, depth: 1, height: 1 }, cover: "none", blocksMovement: true, glow: null }),
  },
};
