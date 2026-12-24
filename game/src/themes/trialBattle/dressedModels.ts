import type { PartFit } from "../../domain/model/look";
import DRESSED from "./content/dressedFigures.json";

/** The models there are of a dressed figure: for ordinary 3D, for pixel art made from that by script, and, of some, sculpted for pixel art. */
export type DressedLook = "smooth" | "pixel" | "sculpted";

interface Models {
  readonly body: string;
  /** All bones, under whatever it wears. */
  readonly fleshless?: boolean;
  readonly held: readonly { readonly model: string; readonly bone: string; readonly fit: PartFit }[];
}

/** The content's dressed figures as each look draws them, by their ids; `pipeline/dressed/` makes the models and writes the list. */
export const DRESSED_MODELS: Readonly<Record<DressedLook, Readonly<Record<string, Models>>>> = { smooth: modelsFor("smooth"), pixel: modelsFor("pixel"), sculpted: modelsFor("sculpted") };

/** Who stands in for a fighter without a figure of its own, so that nobody is missing from a camp or a battle: its figure isn't made yet, or its type was deleted while a saved game still had it. */
export const STAND_IN_FIGURE = "masked-brute";

function modelsFor(look: DressedLook): Readonly<Record<string, Models>> {
  const figures: readonly (readonly [string, Partial<Record<DressedLook, Models>>])[] = Object.entries(DRESSED);
  return Object.fromEntries(figures.flatMap(([id, looks]) => (looks[look] ? [[id, looks[look]]] : [])));
}
