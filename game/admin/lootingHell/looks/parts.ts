import { SOCKETS } from "../../../src/domain/model/look.ts";
import { uniqueId } from "../../editor/ids.ts";
import type { JsonObject } from "../../editor/json.ts";
import { idOf } from "../../editor/json.ts";
import type { Collection, Field, Option } from "../../editor/schema.ts";
import { BLANK_SOURCE, PICTURE_DRAFTS, sourceFields, sourceOf } from "../sources/modelSource.ts";
import { isInWardrobe } from "../wardrobe/figure.ts";
import { HANDLINGS } from "../wardrobe/handling.ts";

/** Where a part goes on a fighter. Each is a bone of the pipeline's skeleton that a part is held at. */
export const PART_PLACES: readonly (Option & { readonly bones: readonly string[] })[] = [
  { id: "hand", label: "Held in a hand", bones: [SOCKETS.rightHand, SOCKETS.leftHand] },
  { id: "hat", label: "Worn on the head", bones: [SOCKETS.head] },
  { id: "head", label: "A head in place of the body's own", bones: [SOCKETS.head] },
  { id: "back", label: "Carried on the back", bones: [SOCKETS.back] },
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

/** A made or imported part's longest side, in metres: what its model is scaled to. */
const LENGTH: Field = { kind: "number", key: "length", label: "Length (m)", min: 0.05, max: 5, step: 0.01, beside: "made", shownWhen: { key: "source", is: ["import", "ai"] } };

const AXES = ["x", "y", "z"] as const;
const DEGREES = { min: -180, max: 180 } as const;
const SHIFT = { min: -1, max: 1, step: 0.01 } as const;

/**
 * How a part sits at its socket: turned about the socket's own axes, in degrees, then moved along
 * them, in metres. The game applies it when it assembles a fighter, so it changes without a new model.
 */
export const FIT: Field = {
  kind: "group",
  key: "fit",
  label: "Fit at the socket",
  advanced: true,
  fields: [
    { kind: "group", key: "turn", label: "Turn (°)", fields: AXES.map((axis): Field => ({ kind: "number", key: axis, label: axis.toUpperCase(), ...DEGREES })) },
    { kind: "group", key: "offset", label: "Move (m)", fields: AXES.map((axis): Field => ({ kind: "number", key: axis, label: axis.toUpperCase(), ...SHIFT })) },
  ],
};

/** A part that sits at its socket as modelled. */
export const NO_FIT: JsonObject = { turn: { x: 0, y: 0, z: 0 }, offset: { x: 0, y: 0, z: 0 } };

/** Placeholders only the first fighters hold; the dressed figures have better. */
const OLD_HELD: readonly string[] = ["sword", "katzbalger"];

/**
 * A rigid part a fighter holds: a weapon, a tool. Those of the dressed figures are painted by the
 * wardrobe's scripts; another's model is a placeholder shape, an imported model, or one made by AI from a
 * picture, scaled to its length. What the first fighters wear and carry on their backs is here
 * too, but put away: a dressed figure's clothes are the wardrobe's.
 */
export const PARTS: Collection = {
  id: "parts",
  label: "Weapons and tools",
  itemLabel: "weapon or tool",
  canAdd: true,
  made: {
    label: "3D model",
    madeFrom: (record) => {
      const what = sourceOf(record);
      return "from" in what && !("shape" in what.from) ? { from: { ...what.from, length: record["length"] ?? 1 } } : what;
    },
  },
  madeElsewhere: (part) => (isInWardrobe(idOf(part)) ? { words: "Its model is made by the wardrobe's scripts, not here." } : null),
  putAway: (part) => part["place"] !== "hand" || OLD_HELD.includes(idOf(part)),
  drafts: PICTURE_DRAFTS,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", hidden: true },
      { kind: "text", key: "name", label: "Name" },
      { kind: "choice", key: "place", label: "Goes", options: PART_PLACES, hidden: true },
      { kind: "choice", key: "handling", label: "How it's used", options: HANDLINGS, shownWhen: { key: "place", is: ["hand"] } },
      ...sourceFields(PART_SHAPES),
      LENGTH,
      FIT,
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, place: "hand", handling: "swing", ...BLANK_SOURCE, length: 1, fit: NO_FIT }),
  },
};
