import { idOf, objectAt, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { ChoiceField, ContentSnapshot } from "../../editor/schema.ts";
import { BODIES, bodyOf } from "./bodies.ts";
import type { Body } from "./bodies.ts";
import { isWeapon, itemOf, itemsOf } from "./carried.ts";
import type { Slot } from "./slots.ts";

/** A slot that gear is worn in, and the section of a figure that keeps it. */
interface GearSlot {
  readonly section: string;
  readonly slot: Slot;
}

/** The slots of a body that gear may be worn in. */
export const gearSlots = ({ wears }: Body): readonly GearSlot[] => wears.flatMap(({ key, slots }) => slots.filter((slot) => slot.forGear).map((slot) => ({ section: key, slot })));

/** Every piece that gear may look like, on any body. */
const PIECES = [...new Map(BODIES.flatMap(gearSlots).flatMap(({ slot }) => slot.choices.filter((choice) => !choice.empty)).map(({ id, label }) => [id, { id, label }])).values()];
const UNSEEN = "none";
/** What a piece of gear looks like on whoever carries it. Most of it isn't seen. */
export const GEAR_LOOK: ChoiceField = {
  kind: "choice",
  key: "worn",
  label: "Looks like",
  options: [{ id: UNSEEN, label: "Nothing" }, ...PIECES],
  unset: UNSEEN,
  shownWhen: { key: "weapon", not: true },
  hint: "Every fighter type that carries it wears it, and no other does.",
};

/** The piece that something carried looks like as it is worn; empty for what isn't seen, and for a weapon. */
const lookOf = (item: JsonObject | undefined): string => (item && !isWeapon(item) ? textOf(item[GEAR_LOOK.key]) : "");

const fits = ({ choices }: Slot, piece: string): boolean => choices.some((choice) => choice.id === piece && !choice.empty);

/** What a slot has while nothing is chosen for it. */
const emptyOf = ({ choices }: Slot): string => (choices.find((choice) => choice.empty) ?? choices[0])?.id ?? "";

/** A piece as it is kept with the figure itself: not at all where gear looks like it, as it is then worn by whoever carries that. */
export const keptInSlot = (slot: Slot, piece: string, content: ContentSnapshot): string => (itemsOf(content).some((item) => lookOf(item) === piece) ? emptyOf(slot) : piece);

/** A figure with the gear on that is carried, each in its slot, over what the figure itself has there. */
export function wearing(figure: JsonObject, carried: readonly string[], content: ContentSnapshot): JsonObject {
  const looks = carried.map((id) => lookOf(itemOf(id, content)));
  return gearSlots(bodyOf(figure)).reduce((dressed, { section, slot }) => {
    const { [slot.key]: kept } = objectAt(dressed, section);
    const piece = looks.find((look) => fits(slot, look)) ?? (kept === undefined ? undefined : keptInSlot(slot, textOf(kept), content));
    return piece === undefined ? dressed : { ...dressed, [section]: { ...objectAt(dressed, section), [slot.key]: piece } };
  }, figure);
}

/** What is carried once a piece was chosen for a slot: the gear that looks like it, where there is any, and no other that is worn there. */
export function withWorn(carried: readonly string[], slot: Slot, piece: string, content: ContentSnapshot): readonly string[] {
  const gear = itemsOf(content).find((item) => fits(slot, piece) && lookOf(item) === piece);
  return [...carried.filter((id) => !fits(slot, lookOf(itemOf(id, content)))), ...(gear ? [idOf(gear)] : [])];
}
