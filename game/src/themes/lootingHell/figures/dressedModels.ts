import type { InjuryMark, PartFit } from "../../../domain/model/look";
import { WHOLE_FIGURE } from "../../../domain/model/look";
import DRESSED from "./dressedFigures.json";
import type { DressedLook } from "./dressedLooks";
import { DRESSED_LOOKS } from "./dressedLooks";

interface Models {
  readonly body: string;
  /** All bones, under whatever it wears. */
  readonly fleshless?: boolean;
  readonly held: readonly { readonly model: string; readonly bone: string; readonly fit: PartFit; readonly loaded?: boolean }[];
}

/** The content's dressed figures as each look draws them, by their ids; `pipeline/dressed/` makes the models and writes the list. */
export const DRESSED_MODELS: Readonly<Record<DressedLook, Readonly<Record<string, Models>>>> = Object.fromEntries(DRESSED_LOOKS.map((look) => [look, modelsFor(look)])) as Record<DressedLook, Readonly<Record<string, Models>>>;

/**
 * How each lasting injury of the rules shows on a dressed figure, by the meshes that its model for ordinary 3D and the
 * one sculpted for pixel art hold for it (`pipeline/dressed/`): what covers the lost left eye, the bound left hand, and
 * the peg with the whole figure once more without the leg that it stands in for.
 */
export const INJURY_MARKS: Readonly<Record<string, InjuryMark>> = {
  "lost-eye": { adds: ["lost-eye"], lostEye: 1 },
  "smashed-leg": { adds: ["smashed-leg", `${WHOLE_FIGURE}-smashed-leg`], drops: [WHOLE_FIGURE] },
  "mangled-hand": { adds: ["mangled-hand"] },
};

/** Who stands in for a fighter without a figure of its own, so that nobody is missing from a camp or a battle: its figure isn't made yet, or its type was deleted while a saved game still had it. */
export const STAND_IN_FIGURE = "masked-brute";

function modelsFor(look: DressedLook): Readonly<Record<string, Models>> {
  const figures: readonly (readonly [string, Partial<Record<DressedLook, Models>>])[] = Object.entries(DRESSED);
  return Object.fromEntries(figures.flatMap(([id, looks]) => (looks[look] ? [[id, looks[look]]] : [])));
}
