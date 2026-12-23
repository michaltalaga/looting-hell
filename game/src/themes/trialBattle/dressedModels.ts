import type { PartFit } from "../../domain/model/look";
import DRESSED from "./content/dressedFigures.json";

/** The looks that each have models of their own of a dressed figure: ordinary 3D, and pixel art. */
export type DressedLook = "smooth" | "pixel";

interface Models {
  readonly body: string;
  readonly held: readonly { readonly model: string; readonly bone: string; readonly fit: PartFit }[];
}

/** The content's dressed figures as each look draws them, by their ids; `pipeline/dressed/` makes the models and writes the list. */
export const DRESSED_MODELS: Readonly<Record<DressedLook, Readonly<Record<string, Models>>>> = { smooth: modelsFor("smooth"), pixel: modelsFor("pixel") };

function modelsFor(look: DressedLook): Readonly<Record<string, Models>> {
  return Object.fromEntries(Object.entries(DRESSED).map(([id, looks]) => [id, looks[look]]));
}
