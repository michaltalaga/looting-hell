import type { FigureSet } from "../../../src/composition/trialFigures.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { PanelView } from "../../editor/schema.ts";
import type { Figure } from "../../stage/figure.ts";
import type { PixelFigures } from "./pixelFigures.ts";

/** What a 3D view shows for its record. */
export interface Scene {
  /** At the best quality there is. */
  readonly figures: readonly Figure[];
  /** The same from each of the other models that the game's looks draw it from, where there are such: each look is offered only where its own are here. Asked for only when it is to be shown, as what isn't made yet is then made. */
  readonly alsoAs?: Partial<Record<FigureSet, () => OtherScene>>;
  /** Whether nothing better was made yet than the simple models drawn for pixel art. */
  readonly simple?: boolean;
  /** What can't be shown yet, and why. */
  readonly notes: readonly string[];
}

/** A scene from other models than the best: in pixel art, or drawn. */
export interface OtherScene {
  readonly figures: readonly Figure[];
  /** Said while some of the figures still show as they were, as they are being made as they are now. */
  readonly making?: string;
  /** What couldn't be made, and why. */
  readonly notes: readonly string[];
}

/** What to show for a record as it stands now, with the models made so far. */
export type Describe = (record: JsonObject, view: PanelView, pixels: PixelFigures) => Scene;

/** Several scenes as one, side by side. */
export function sideBySide(scenes: readonly OtherScene[]): OtherScene {
  const making = scenes.find((scene) => scene.making !== undefined)?.making;
  return { figures: scenes.flatMap(({ figures }) => figures), ...(making === undefined ? {} : { making }), notes: [...new Set(scenes.flatMap(({ notes }) => notes))] };
}
