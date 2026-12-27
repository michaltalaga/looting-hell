import type { FighterFigure, HeldPart } from "../../src/presentation/battle/fighterFigure.ts";
import type { Attachment, Figure } from "../stage/figure.ts";
import { CREATURE_MOVES } from "./wardrobe/handling.ts";

/** Where the page reads a model the game names by its own address. */
export const servedFrom = (model: string): string => `/${model}`;

/** A figure as the game puts it together, on the editor's stage, which offers those of a creature's moves that its model has. */
export function figureInGame({ body, show, tints, held, lostEyes }: FighterFigure): Figure {
  return { model: servedFrom(body), show, tints, ...(lostEyes ? { lostEyes } : {}), attached: held.map(attachment), moves: CREATURE_MOVES };
}

function attachment({ model, bone, fit, loaded }: HeldPart): Attachment {
  const held = { model: servedFrom(model), bone, ...(loaded ? { loaded } : {}) };
  if (!fit) return held;
  const { turn, offset } = fit;
  return { ...held, turn: [turn.x, turn.y, turn.z], offset: [offset.x, offset.y, offset.z] };
}
