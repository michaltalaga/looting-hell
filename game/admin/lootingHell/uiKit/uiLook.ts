import { asArray, isJsonObject, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { Field, Option } from "../../editor/schema.ts";

/** What a warband's interface is made of: every piece is one of these, each drawn from words of its own. */
export type Material = "sheet" | "button" | "mainButton" | "seal";

export const MATERIALS: readonly (Option & { readonly id: Material })[] = [
  { id: "sheet", label: "Cards and notes" },
  { id: "button", label: "Buttons" },
  { id: "mainButton", label: "The main button" },
  { id: "seal", label: "Round seals" },
];

/** The key of a warband's UI look, and in it of the words every piece shares. */
export const UI_LOOK = "uiLook";
const MOOD = "mood";

/**
 * What a warband's UI kit is drawn from, in words: what each kind of piece is made of, and the mood they
 * share. It is a look of its own, apart from the concept art: a picture's style (its ink, its bright
 * colours) made frames that fitted the picture and not the game's screens.
 */
export const UI_LOOK_FIELD: Field = {
  kind: "group",
  key: UI_LOOK,
  label: "What it is made of",
  folded: true,
  fields: [...MATERIALS.map(({ id, label }): Field => ({ kind: "text", key: id, label, long: true })), { kind: "text", key: MOOD, label: "Mood of all of them", long: true }],
};

/** The words one piece is drawn from. */
export interface MaterialWords {
  /** What it is made of. */
  readonly material: string;
  readonly mood: string;
}

/**
 * The words for a warband's pieces of one material: its UI look's own, or, where that says nothing about
 * them, the style its concept art is drawn in; null when there are neither.
 */
export function wordsFor(warband: JsonObject, material: Material): MaterialWords | null {
  const look = warband[UI_LOOK];
  const said = isJsonObject(look) ? textOf(look[material]).trim() : "";
  const mood = isJsonObject(look) ? textOf(look[MOOD]).trim() : "";
  if (said) return { material: said, mood };
  const style = asArray(warband["styleWords"]).map((word) => textOf(word)).filter(Boolean).join(", ");
  return style ? { material: `${PLAIN[material]}, in this style: ${style}`, mood } : null;
}

/** Each material where only a style is known. */
const PLAIN: Readonly<Record<Material, string>> = {
  sheet: "A blank sheet with worn edges and a small fixing in each corner",
  button: "A short blank plaque with a small fixing at its left end and one at its right end",
  mainButton: "A short blank plaque in one strong dark colour, with a small fixing at its left end and one at its right end",
  seal: "A round seal with a pressed rim and a plain flat empty face",
};
