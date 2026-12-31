import type { FigureSet } from "../../../src/composition/figureSets.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { PanelView } from "../../editor/schema.ts";
import type { Figure } from "../../stage/figure.ts";
import type { PixelFigures } from "./pixelFigures.ts";

/** What is said of a thing that only a stand-in was made of. */
export const NOT_FOR_PIXELS = "Not made for pixel art yet";

/** What a 3D view shows for its record. */
export interface Scene {
  /** From the models made for ordinary 3D, or the only ones there are. */
  readonly figures: readonly Figure[];
  /** The same from each of the other models that the game's looks draw it from, where there are such: each look is offered only where its own are here. Asked for only when it is to be shown, as what isn't made yet is then made. */
  readonly alsoAs?: Partial<Record<FigureSet, () => OtherScene>>;
  /** Whether only a stand-in was made of it yet. */
  readonly simple?: boolean;
  /** What can't be shown yet, and why. */
  readonly notes: readonly string[];
}

/** A scene from the models made for another look, such as pixel art. */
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
