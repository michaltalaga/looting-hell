import type { FigureOrder } from "./boardLook";
import type { FighterFigure, PartGrowth } from "./fighterFigure";
import { figureOf, heldParts } from "./fighterFigure";
import type { ModelUrl } from "./modelCatalogue";

/** The one mesh of a pixel fighter's model. */
const PIXEL_BODY = "fighter";
/** Hats a pixel fighter already wears, painted on: hung on the head too, they would sit one over the other. */
const PAINTED_ON = new Set(["coif"]);
/** How much bigger than made a thing is held, so that it is a few pixels thick. */
export const IN_HAND: PartGrowth = { times: 1.3, longest: 0.9 };
/** The same for all a fighter holds or wears, by its bone: the hat fits the bigger head. */
const GROWN: Readonly<Record<string, PartGrowth>> = { socket_hand_r: IN_HAND, socket_hand_l: IN_HAND, socket_head: { times: 0.95, longest: Infinity }, socket_back: { times: 1.15, longest: Infinity } };

/** What a fighter is drawn as in pixel art: its kind's own pixel fighter, holding what its look says; or, until one is made, its plain figure. */
export function pixelFigureOf({ fighter, warbandTypeId, look, fitOf }: FigureOrder, modelUrl: ModelUrl): FighterFigure | null {
  if (!look) return null;
  const body = modelUrl("pixel-fighters", `${warbandTypeId}.${fighter.recruitId}`);
  if (!body) return figureOf(look, modelUrl, fitOf);
  const hat = look.hat && !PAINTED_ON.has(look.hat) ? look.hat : null;
  return {
    body,
    show: [PIXEL_BODY],
    tints: {},
    held: heldParts({ ...look, hat }, modelUrl, fitOf).map((part) => {
      const grown = GROWN[part.bone];
      return grown ? { ...part, grown } : part;
    }),
  };
}
