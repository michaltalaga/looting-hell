import type { ChoiceField, Field } from "../../editor/schema.ts";
import { BUILDS, DEAD, LIVING } from "./slots.ts";
import type { Slot } from "./slots.ts";

/** What a stout figure's record holds at its stoutest. */
export const STOUTEST = 100;
const STOUTNESS_STEP = 5;

/** A figure's body: skin and weight are for the living, and bones have a colour of their own. */
export const BODY_FIELDS: readonly Field[] = [
  { kind: "choice", key: "build", label: "Build", options: BUILDS, buttons: true },
  { kind: "color", key: "skin", label: "Skin colour", shownWhen: { ...LIVING, in: undefined } },
  { kind: "color", key: "bone", label: "Bone colour", shownWhen: { ...DEAD, in: undefined } },
  { kind: "number", key: "stoutness", label: "Weight", min: 0, max: STOUTEST, step: STOUTNESS_STEP, slider: { low: "Lean", high: "Stout" }, shownWhen: { ...LIVING, in: undefined } },
];

/** A slot's choices as buttons. */
export function slotField(slot: Slot): ChoiceField {
  return { kind: "choice", key: slot.key, label: slot.label, options: slot.choices, buttons: true, ...(slot.onlyWith ? { shownWhen: slot.onlyWith } : {}) };
}

/** A slot's choices, and beside them the colour of what is worn there, while that can be dyed. */
export function slotFields(slot: Slot): Field[] {
  const dyed = slot.choices.filter((choice) => choice.dyed).map((choice) => choice.id);
  return [slotField(slot), ...(slot.dye ? [{ kind: "color", key: slot.dye.key, label: slot.dye.label, shownWhen: { key: slot.key, is: dyed } } satisfies Field] : [])];
}
