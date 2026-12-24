import type { FighterFigure, HeldPart } from "../../src/presentation/battle/fighterFigure.ts";
import { DRESSED_MODELS } from "../../src/themes/trialBattle/dressedModels.ts";
import type { Attachment, Figure, FigureMove } from "../stage/figure.ts";
import { EMPTY_HANDED } from "./wardrobe/handling.ts";

/** Where the page reads a model the game names by its own address. */
export const servedFrom = (model: string): string => `/${model}`;

/** The moves the game plays of its figures, whose clips are named after them. */
const PLAYED: ReadonlySet<string> = new Set(["idle", "walk", "attack", "death"]);

/** Those of a figure's moves that its model in the game has, such as a shot, under the names they have where it makes all of them. */
function inGame(moves: readonly FigureMove[]): readonly FigureMove[] {
  return moves.filter(({ id }) => PLAYED.has(id)).map((move) => ({ ...move, clip: move.id }));
}

/** A figure as the game puts it together, on the editor's stage. */
export function figureInGame({ body, show, tints, held }: FighterFigure): Figure {
  return { model: servedFrom(body), show, tints, attached: held.map(attachment), moves: inGame(EMPTY_HANDED) };
}

/** A dressed figure as the game's pixel looks draw it, sculpted for them where it has been; null while it has no such model. Its moves are named as those it makes in the wardrobe. */
export function dressedInPixels(figureId: string, moves: readonly FigureMove[] = EMPTY_HANDED): Figure | null {
  const made = DRESSED_MODELS.sculpted[figureId] ?? DRESSED_MODELS.pixel[figureId];
  return made ? { model: servedFrom(made.body), attached: made.held.map(attachment), moves: inGame(moves) } : null;
}

function attachment({ model, bone, fit }: HeldPart): Attachment {
  if (!fit) return { model: servedFrom(model), bone };
  const { turn, offset } = fit;
  return { model: servedFrom(model), bone, turn: [turn.x, turn.y, turn.z], offset: [offset.x, offset.y, offset.z] };
}
