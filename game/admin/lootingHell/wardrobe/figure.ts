import { isJsonObject, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import { isShown, standsAt } from "../../editor/schema.ts";
import type { Attachment, Figure, Worn } from "../../stage/figure.ts";
import type { ModelUrl, PartFit } from "../looks/look.ts";
import { EMPTY_HANDED } from "./handling.ts";
import type { HandlingOf } from "./handling.ts";
import { BODY_FIELDS, STOUTEST, slotField } from "./fields.ts";
import { CLOTHES_SLOTS, HAIR_MESHES, HEAD_SLOTS, SKIN_MESHES } from "./slots.ts";
import type { Slot, SlotChoice } from "./slots.ts";

/** Where the wardrobe's models are read, as the game reads its own: `<build>/<piece>.glb`, and what is carried under `held/`. */
const WARDROBE_URL = "/models/wardrobe";
/** The shape every piece can take, for a stouter body. */
const STOUT = "stout";
/** What is carried made in the wardrobe's look, held in place of the plain part of the same id: kitchen things sculpted anew, plain tools and weapons painted anew. */
export const WARDROBE_PARTS: readonly string[] = ["frying-pan", "ladle", "knife", "cleaver", "mallet", "handbell", "halberd", "two-handed-sword", "arquebus", "notched-sword"];

/** Whether a part of this id is held as the wardrobe's look has it. */
export const isInWardrobe = (part: string): boolean => WARDROBE_PARTS.includes(part);

/** The hands, and the bone each holds things at. */
export const HANDS = [
  { key: "right", label: "Right hand", bone: "socket_hand_r" },
  { key: "left", label: "Left hand", bone: "socket_hand_l" },
] as const;

/** A wardrobe model's address. */
export function wardrobeModel(folder: string, piece: string): string {
  return `${WARDROBE_URL}/${folder}/${piece}.glb`;
}

/** The choice each slot of a part of a figure (`head`, `clothes`) stands at, leaving out slots its other choices or its body rule out, such as a goat's hat. */
export function chosen(slots: readonly Slot[], part: string, record: JsonObject): { readonly slot: Slot; readonly choice: SlotChoice }[] {
  const place = { holder: objectAt(record, part), fields: slots.map(slotField), record };
  return slots.flatMap((slot) => {
    const field = slotField(slot);
    if (!isShown(field, place)) return [];
    const stands = standsAt(field, place);
    const choice = slot.choices.find((candidate) => candidate.id === stands);
    return choice ? [{ slot, choice }] : [];
  });
}

/** A dressed figure as the stage shows it: its body, the pieces it wears, coloured, what it holds, and the moves it makes with that. */
export function dressedFigure(record: JsonObject, modelUrl: ModelUrl, fitOf: PartFit, handlingOf: HandlingOf): Figure {
  const body = objectAt(record, "body");
  const build = textOf(body["build"]);
  const has = (key: string) => BODY_FIELDS.some((field) => field.key === key && isShown(field, { holder: body, fields: BODY_FIELDS, record }));
  const skin = textOf(body[has("skin") ? "skin" : "bone"]);
  const hands = objectAt(record, "hands");
  const parts = [{ part: "head", slots: HEAD_SLOTS }, { part: "clothes", slots: CLOTHES_SLOTS }];
  const taken = parts.flatMap(({ part, slots }) => chosen(slots, part, record).map(({ slot, choice }) => ({ choice, colour: choice.dyed && slot.dye ? textOf(objectAt(record, part)[slot.dye.key]) : "" })));
  const instead: Readonly<Record<string, string>> = Object.assign({}, ...taken.map(({ choice }) => choice.instead));
  return {
    model: wardrobeModel(build, "body"),
    hide: taken.flatMap(({ choice }) => choice.covers ?? []),
    tints: everyOf(SKIN_MESHES, skin),
    exactColours: true,
    worn: taken.flatMap(({ choice, colour }) => choice.pieces.map((piece): Worn => ({ model: wardrobeModel(build, instead[piece] ?? piece), tints: { ...everyOf(["skin"], skin), ...everyOf(["dyed", ...HAIR_MESHES], colour) } }))),
    shapes: has("stoutness") ? { [STOUT]: (Number(body["stoutness"]) || 0) / STOUTEST } : {},
    attached: heldBy(hands, modelUrl, fitOf),
    moves: handlingOf(textOf(hands["right"]))?.moves ?? EMPTY_HANDED,
  };
}

function heldBy(hands: JsonObject, modelUrl: ModelUrl, fitOf: PartFit): Attachment[] {
  return HANDS.flatMap(({ key, bone }) => {
    const part = textOf(hands[key]);
    const model = isInWardrobe(part) ? wardrobeModel("held", part) : part ? modelUrl("parts", part) : null;
    return model ? [{ model, bone, ...fitOf(part) }] : [];
  });
}

function objectAt(record: JsonObject, key: string): JsonObject {
  const value = record[key];
  return isJsonObject(value) ? value : {};
}

/** The same colour for each of these meshes; none where no colour is given. */
function everyOf(meshes: readonly string[], colour: string): Record<string, string> {
  return colour ? Object.fromEntries(meshes.map((mesh) => [mesh, colour])) : {};
}
