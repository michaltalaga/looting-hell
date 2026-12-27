import type { InjuryMark, PartFit } from "../../domain/model/look";
import DRESSED from "./content/dressedFigures.json";

/** The models there are of a dressed figure: for ordinary 3D, for pixel art made from that by script, and, of some, sculpted for pixel art, that once more clearer from near, or the one for ordinary 3D drawn over by an AI. */
export type DressedLook = "smooth" | "pixel" | "sculpted" | "clear" | "drawn";

interface Models {
  readonly body: string;
  /** All bones, under whatever it wears. */
  readonly fleshless?: boolean;
  readonly held: readonly { readonly model: string; readonly bone: string; readonly fit: PartFit; readonly loaded?: boolean }[];
}

/** The content's dressed figures as each look draws them, by their ids; `pipeline/dressed/` makes the models and writes the list. */
export const DRESSED_MODELS: Readonly<Record<DressedLook, Readonly<Record<string, Models>>>> = { smooth: modelsFor("smooth"), pixel: modelsFor("pixel"), sculpted: modelsFor("sculpted"), clear: modelsFor("clear"), drawn: modelsFor("drawn") };

/**
 * How each lasting injury of the rules shows on a dressed figure, by the meshes that its model for ordinary 3D and the
 * one sculpted for pixel art hold for it (`pipeline/dressed/`): what covers the lost left eye, the bound left hand, and
 * the peg with the whole figure once more without the leg that it stands in for.
 */
export const INJURY_MARKS: Readonly<Record<string, InjuryMark>> = {
  "lost-eye": { adds: ["lost-eye"], lostEye: 1 },
  "smashed-leg": { adds: ["smashed-leg", "fighter-smashed-leg"], drops: ["fighter"] },
  "mangled-hand": { adds: ["mangled-hand"] },
};

/** Who stands in for a fighter without a figure of its own, so that nobody is missing from a camp or a battle: its figure isn't made yet, or its type was deleted while a saved game still had it. */
export const STAND_IN_FIGURE = "masked-brute";

function modelsFor(look: DressedLook): Readonly<Record<string, Models>> {
  const figures: readonly (readonly [string, Partial<Record<DressedLook, Models>>])[] = Object.entries(DRESSED);
  return Object.fromEntries(figures.flatMap(([id, looks]) => (looks[look] ? [[id, looks[look]]] : [])));
}
