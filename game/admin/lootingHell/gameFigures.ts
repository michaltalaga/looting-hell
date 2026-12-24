import type { FighterFigure, HeldPart } from "../../src/presentation/battle/fighterFigure.ts";
import { DRESSED_MODELS } from "../../src/themes/trialBattle/dressedModels.ts";
import type { Attachment, Figure } from "../stage/figure.ts";

/** Where the page reads a model the game names by its own address. */
export const servedFrom = (model: string): string => `/${model}`;

/** A figure as the game puts it together, on the editor's stage. */
export function figureInGame({ body, show, tints, held }: FighterFigure): Figure {
  return { model: servedFrom(body), show, tints, attached: held.map(attachment) };
}

/** A dressed figure as the game's pixel looks draw it, sculpted for them where it has been; null while it has no such model. */
export function dressedInPixels(figureId: string): Figure | null {
  const made = DRESSED_MODELS.sculpted[figureId] ?? DRESSED_MODELS.pixel[figureId];
  return made ? { model: servedFrom(made.body), attached: made.held.map(attachment) } : null;
}

function attachment({ model, bone, fit }: HeldPart): Attachment {
  if (!fit) return { model: servedFrom(model), bone };
  const { turn, offset } = fit;
  return { model: servedFrom(model), bone, turn: [turn.x, turn.y, turn.z], offset: [offset.x, offset.y, offset.z] };
}
