import type { FigureSet } from "../../../../src/composition/figureSets.ts";
import type { JsonObject } from "../../../editor/json.ts";
import type { Figure } from "../../../stage/figure.ts";
import type { PixelFigures } from "../pixelFigures.ts";
import type { OtherScene } from "../scene.ts";

/** A figure as the content has it, and as it is put together from the wardrobe for ordinary 3D. */
export interface OwnedFigureShown {
  readonly own: JsonObject;
  readonly figure: Figure;
}

/** Models of dressed figures besides those for ordinary 3D that some of the game's looks draw them from. The editor offers those looks for the figures that have such a model. */
export interface OtherModels {
  readonly set: FigureSet;
  /** What shows a figure from its model of these; null where it has none. */
  readonly sceneOf: (shown: OwnedFigureShown, pixels: PixelFigures) => (() => OtherScene) | null;
}
