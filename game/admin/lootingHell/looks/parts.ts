import { uniqueId } from "../../editor/ids.ts";
import { idOf } from "../../editor/json.ts";
import type { Collection, Option } from "../../editor/schema.ts";

/** Where a part goes on a fighter. Each is a bone of the pipeline's skeleton that a part is held at. */
export const PART_PLACES: readonly (Option & { readonly bones: readonly string[] })[] = [
  { id: "hand", label: "Held in a hand", bones: ["socket_hand_r", "socket_hand_l"] },
  { id: "hat", label: "Worn on the head", bones: ["socket_head"] },
  { id: "head", label: "A head in place of the body's own", bones: ["socket_head"] },
  { id: "back", label: "Carried on the back", bones: ["socket_back"] },
];

/**
 * The shapes the pipeline's parts.py knows how to make, placeholders until AI-made parts replace them.
 * A new one is a builder there and a line here.
 */
export const PART_SHAPES: readonly Option[] = [
  { id: "sword", label: "Sword" },
  { id: "katzbalger", label: "Katzbalger" },
  { id: "two_handed_sword", label: "Two-handed sword" },
  { id: "knife", label: "Knife" },
  { id: "cleaver", label: "Cleaver" },
  { id: "halberd", label: "Halberd" },
  { id: "scythe", label: "Scythe" },
  { id: "frying_pan", label: "Frying pan" },
  { id: "ladle", label: "Ladle" },
  { id: "handbell", label: "Handbell" },
  { id: "mallet", label: "Mallet" },
  { id: "arquebus", label: "Arquebus" },
  { id: "drum", label: "Drum" },
  { id: "great_sack", label: "Great sack" },
  { id: "kettle_hat", label: "Kettle hat" },
  { id: "felt_cap", label: "Felt cap" },
  { id: "beret", label: "Landsknecht beret" },
  { id: "coif", label: "Linen coif" },
];

/** A rigid part a fighter holds, wears or carries: a weapon, a hat, a sack. Its model is made from its shape. */
export const PARTS: Collection = {
  id: "parts",
  label: "Parts",
  itemLabel: "part",
  canAdd: true,
  made: { label: "3D model", madeFrom: (record) => (record["shape"] ? { from: { shape: record["shape"] } } : { cannot: "Choose its shape first" }) },
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", readOnly: true },
      { kind: "text", key: "name", label: "Name" },
      { kind: "choice", key: "place", label: "Goes", options: PART_PLACES },
      { kind: "choice", key: "shape", label: "Shape", options: PART_SHAPES },
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, place: "hand", shape: "" }),
  },
};
