import { SOCKETS } from "../../../src/domain/model/look.ts";
import type { ModelUrl } from "../../../src/presentation/battle/modelCatalogue.ts";
import type { JsonObject } from "../../editor/json.ts";
import { objectAt, textOf } from "../../editor/json.ts";
import { isShown, standsAt } from "../../editor/schema.ts";
import type { Attachment, Figure, Worn } from "../../stage/figure.ts";
import { placedBy } from "../gameFigures.ts";
import type { FitOf } from "../looks/look.ts";
import type { Body } from "./bodies.ts";
import { BODIES, bodyOf, heldInUse } from "./bodies.ts";
import { STOUTEST, slotField } from "./fields.ts";
import type { Handling, HandlingOf } from "./handling.ts";
import type { Section, Slot, SlotChoice } from "./slots.ts";

/** Where the wardrobe's models are read, as the game reads its own: `<build>/<piece>.glb`, and what is carried under `held/`. */
const WARDROBE_URL = "/models/wardrobe";
/** The shape every piece can take, for a stouter body. */
const STOUT = "stout";
/** The mesh of a piece that shows skin, so takes the body's colour, and the one that a slot's colour dyes where it names no other. */
const BARE = "skin";
const DYED = "dyed";
/** What is carried made in the wardrobe's look, held in place of the plain part of the same id: kitchen things sculpted anew, plain tools and weapons painted anew. */
export const WARDROBE_PARTS: readonly string[] = ["frying-pan", "ladle", "knife", "cleaver", "mallet", "hammer", "handbell", "halberd", "two-handed-sword", "arquebus", "bow", "crossbow", "notched-sword", "spade", "stamp"];

/** What a figure's own body is pointed at as, and each thing on it: the place its choice is kept at in the figure's record. */
export const BODY_PART = "body.build";

/** Whether a part of this id is held as the wardrobe's look has it. */
export const isInWardrobe = (part: string): boolean => WARDROBE_PARTS.includes(part);

/** A wardrobe model's address. */
export function wardrobeModel(folder: string, piece: string): string {
  return `${WARDROBE_URL}/${folder}/${piece}.glb`;
}

/** The piece that a wardrobe model is of. */
export const pieceOf = (model: string): string => model.slice(model.lastIndexOf("/") + 1, model.lastIndexOf("."));

/** What a figure has in each slot of a section, leaving out slots its other choices or its body rule out, such as a goat's hat. */
function chosen({ key, slots }: Section, record: JsonObject): { readonly slot: Slot; readonly choice: SlotChoice }[] {
  const place = { holder: objectAt(record, key), fields: slots.map(slotField), record };
  return slots.flatMap((slot) => {
    const field = slotField(slot);
    if (!isShown(field, place)) return [];
    const stands = standsAt(field, place);
    const choice = slot.choices.find((candidate) => candidate.id === stands);
    return choice ? [{ slot, choice }] : [];
  });
}

/** A figure dressed from the wardrobe as the stage shows it: its body, the pieces it wears, coloured, what it holds, and the moves it makes with that. */
export function dressedFigure(record: JsonObject, modelUrl: ModelUrl, fitOf: FitOf, handlingOf: HandlingOf, bodies: readonly Body[] = BODIES): Figure {
  const body = bodyOf(record, bodies);
  const kept = objectAt(record, "body");
  const own = body.colour && textOf(kept[body.colour.key], body.colour.blank);
  const taken = body.wears.flatMap((section) => chosen(section, record).map(({ slot, choice }) => ({ choice, part: `${section.key}.${slot.key}`, dyes: choice.dyed && slot.dye ? everyOf(slot.dye.meshes ?? [DYED], textOf(objectAt(record, section.key)[slot.dye.key], slot.dye.blank)) : {} })));
  const handling = handlingOf(heldInUse(record, bodies));
  const instead: Readonly<Record<string, string>> = Object.assign({}, ...taken.map(({ choice }) => choice.instead));
  return {
    model: wardrobeModel(body.id, "body"),
    part: BODY_PART,
    hide: taken.flatMap(({ choice }) => choice.covers ?? []),
    tints: everyOf(body.regions, own),
    exactColours: true,
    worn: taken.flatMap(({ choice, part, dyes }) => choice.pieces.map((piece): Worn => ({ part, model: wardrobeModel(body.id, instead[piece] ?? piece), tints: { ...everyOf([BARE], own), ...dyes } }))),
    shapes: body.stout ? { [STOUT]: (Number(kept["stoutness"]) || 0) / STOUTEST } : {},
    attached: [...heldBy(body, objectAt(record, "hands"), modelUrl, fitOf), ...loadedBy(handling)],
    moves: handling?.moves ?? body.moves,
  };
}

function heldBy({ grips }: Body, held: JsonObject, modelUrl: ModelUrl, fitOf: FitOf): Attachment[] {
  return grips.flatMap(({ key, bone }) => {
    const part = textOf(held[key]);
    const model = isInWardrobe(part) ? wardrobeModel("held", part) : part ? modelUrl("parts", part) : null;
    return model ? [{ part: `hands.${key}`, model, bone, ...placedBy(fitOf(part)) }] : [];
  });
}

/** What a weapon shoots, at the bone that the moves bring it by: the hand that loads it is empty otherwise. */
const loadedBy = (handling: Handling | undefined): Attachment[] => (handling?.loads ? [{ model: wardrobeModel("held", handling.loads), bone: SOCKETS.leftHand, loaded: true }] : []);

/** The same colour for each of these meshes; none where there is no colour. */
const everyOf = (meshes: readonly string[], colour: string | undefined): Record<string, string> => (colour === undefined ? {} : Object.fromEntries(meshes.map((mesh) => [mesh, colour])));
