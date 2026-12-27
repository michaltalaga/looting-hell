import type { ChoiceField, Condition, Field, RefField } from "../../editor/schema.ts";
import type { Body, Grip } from "./bodies.ts";
import type { Dye, Slot } from "./slots.ts";

/** What a stout figure's record holds at its stoutest. */
export const STOUTEST = 100;
const STOUTNESS_STEP = 5;

/** Holds while a figure stands on one of the bodies of this kind. */
const onBodies = (bodies: readonly Body[], kind: (body: Body) => boolean): Condition => ({ in: "body", key: "build", is: bodies.filter(kind).map((body) => body.id) });

/** One of each key, as bodies share what they have alike. */
const oneOfEach = <T extends { readonly key: string }>(all: readonly T[]): T[] => all.filter(({ key }, place) => all.findIndex((other) => other.key === key) === place);

const colourField = ({ key, label, blank }: Dye, shownWhen: Condition): Field => ({ kind: "color", key, label, unset: blank, shownWhen });

/** Which body a figure stands on, its colour, and how stout it is where it can be. */
export function bodyFields(bodies: readonly Body[]): readonly Field[] {
  const colours = oneOfEach(bodies.flatMap(({ colour }) => (colour ? [colour] : [])));
  return [
    { kind: "choice", key: "build", label: "Model", options: bodies, buttons: true },
    ...colours.map((colour) => colourField(colour, onBodies(bodies, (body) => body.colour?.key === colour.key))),
    { kind: "number", key: "stoutness", label: "Weight", min: 0, max: STOUTEST, step: STOUTNESS_STEP, slider: { low: "Lean", high: "Stout" }, shownWhen: onBodies(bodies, (body) => body.stout) },
  ];
}

/** What can be worn on these bodies, section by section, each shown on the bodies that have it. */
export function wearFields(bodies: readonly Body[]): readonly Field[] {
  const sections = oneOfEach(bodies.flatMap((body) => body.wears));
  return sections.map(({ key, label, slots }) => ({ kind: "group", key, label, fields: slots.flatMap(slotFields), shownWhen: onBodies(bodies, (body) => body.wears.some((section) => section.key === key)) }));
}

/** What a grip may hold, the first or a later one of its body, and when it may hold anything, where that isn't always. */
export type GripOffer = (grip: Grip, place: number) => Pick<RefField, "collection" | "where" | "offers" | "shownWhen">;

/** Anything made to be held in a hand, whatever else is held. */
const ANY_PART: GripOffer = () => ({ collection: "parts", where: { key: "place", value: "hand" } });

/** What these bodies hold, each grip shown on the bodies that have it. */
export function gripFields(bodies: readonly Body[], offer: GripOffer = ANY_PART): Field {
  const grips = oneOfEach(bodies.flatMap((body) => body.grips));
  const fields = grips.map((grip, place): Field => ({ kind: "ref", key: grip.key, label: grip.label, none: "Empty", buttons: true, shownWhen: onBodies(bodies, (body) => body.grips.some(({ key }) => key === grip.key)), ...offer(grip, place) }));
  return { kind: "group", key: "hands", label: "Hands", fields, shownWhen: onBodies(bodies, (body) => body.grips.length > 0) };
}

/** A slot's choices as buttons, the first worn until another is chosen. */
export function slotField(slot: Slot): ChoiceField {
  return { kind: "choice", key: slot.key, label: slot.label, options: slot.choices, buttons: true, unset: slot.choices[0]?.id ?? "", ...(slot.onlyWith ? { shownWhen: slot.onlyWith } : {}) };
}

/** A slot's choices, and beside them the colour of what is worn there, while that can be dyed. */
function slotFields(slot: Slot): Field[] {
  const dyed = slot.choices.filter((choice) => choice.dyed).map((choice) => choice.id);
  return [slotField(slot), ...(slot.dye ? [colourField(slot.dye, { key: slot.key, is: dyed })] : [])];
}
