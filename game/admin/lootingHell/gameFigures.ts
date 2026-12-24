import type { FighterFigure, HeldPart } from "../../src/presentation/battle/fighterFigure.ts";
import { DRESSED_MODELS } from "../../src/themes/trialBattle/dressedModels.ts";
import type { Attachment, Figure, FigureMove } from "../stage/figure.ts";
import { CREATURE_MOVES, EMPTY_HANDED } from "./wardrobe/handling.ts";

/** Where the page reads a model the game names by its own address. */
export const servedFrom = (model: string): string => `/${model}`;

/** A figure as the game puts it together, on the editor's stage, which offers those of a creature's moves that its model has. */
export function figureInGame({ body, show, tints, held }: FighterFigure): Figure {
  return { model: servedFrom(body), show, tints, attached: held.map(attachment), moves: CREATURE_MOVES };
}

/** A dressed figure as the game's pixel looks draw it, sculpted for them where it has been; null while it has no such model. Its moves are named as those it makes in the wardrobe. */
export function dressedInPixels(figureId: string, moves: readonly FigureMove[] = EMPTY_HANDED): Figure | null {
  const made = DRESSED_MODELS.sculpted[figureId] ?? DRESSED_MODELS.pixel[figureId];
  // A battle model's clips are named after the moves they show.
  const itsOwn = moves.map((move) => ({ ...move, clip: move.id }));
  return made ? { model: servedFrom(made.body), attached: made.held.map(attachment), moves: itsOwn } : null;
}

function attachment({ model, bone, fit }: HeldPart): Attachment {
  if (!fit) return { model: servedFrom(model), bone };
  const { turn, offset } = fit;
  return { model: servedFrom(model), bone, turn: [turn.x, turn.y, turn.z], offset: [offset.x, offset.y, offset.z] };
}
