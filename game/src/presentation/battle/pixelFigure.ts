import type { FigureOrder } from "./boardLook";
import type { FighterFigure } from "./fighterFigure";
import { figureOf, heldParts } from "./fighterFigure";
import type { ModelUrl } from "./modelCatalogue";

/** The one mesh of a pixel fighter's model. */
const PIXEL_BODY = "fighter";
/** Hats a pixel fighter already wears, painted on: hung on the head too, they would sit one over the other. */
const PAINTED_ON = new Set(["coif"]);
/** How much bigger than made each thing is held or worn, by its bone, so that it is a few pixels thick and fits the bigger head. */
const GROWN: Readonly<Record<string, number>> = { socket_hand_r: 1.3, socket_hand_l: 1.3, socket_head: 0.95, socket_back: 1.15 };

/** What a fighter is drawn as in pixel art: its kind's own pixel fighter, holding what its look says; or, until one is made, its plain figure. */
export function pixelFigureOf({ fighter, warbandTypeId, look, fitOf }: FigureOrder, modelUrl: ModelUrl): FighterFigure | null {
  if (!look) return null;
  const body = modelUrl("pixel-fighters", `${warbandTypeId}.${fighter.recruitId}`);
  if (!body) return figureOf(look, modelUrl, fitOf);
  const hat = look.hat && !PAINTED_ON.has(look.hat) ? look.hat : null;
  return { body, show: [PIXEL_BODY], tints: {}, held: heldParts({ ...look, hat }, modelUrl, fitOf).map((part) => ({ ...part, scale: GROWN[part.bone] ?? 1 })) };
}
