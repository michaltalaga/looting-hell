import type { PartFit } from "../../src/domain/model/look.ts";
import type { FighterFigure } from "../../src/presentation/battle/fighterFigure.ts";
import type { Attachment, Figure } from "../stage/figure.ts";
import { CREATURE_MOVES } from "./wardrobe/handling.ts";

/** A figure on the stage with what only the game's own looks ask of it: the eyes it lost, for those that draw eyes themselves. */
export type GameFigure = Figure & Pick<FighterFigure, "lostEyes">;

/** Where the page reads a model the game names by its own address. */
export const servedFrom = (model: string): string => `/${model}`;

/** A figure as the game puts it together, on the editor's stage, which offers those of a creature's moves that its model has. */
export function figureInGame(figure: FighterFigure): Figure {
  return { ...onStage({ ...figure, body: servedFrom(figure.body), held: figure.held.map((part) => ({ ...part, model: servedFrom(part.model) })) }), moves: CREATURE_MOVES };
}

/** A figure put together by the game's own code out of models the editor found, as its stage takes it. */
export function onStage({ body, show, tints, held, lostEyes }: FighterFigure): GameFigure {
  return { model: body, show, tints, ...(lostEyes ? { lostEyes } : {}), attached: held.map(({ model, bone, fit, loaded }): Attachment => ({ model, bone, ...(loaded ? { loaded } : {}), ...placedBy(fit) })) };
}

/** How a part sits at its bone, as the stage takes it. */
export function placedBy(fit: PartFit | null): Pick<Attachment, "turn" | "offset"> {
  return fit ? { turn: [fit.turn.x, fit.turn.y, fit.turn.z], offset: [fit.offset.x, fit.offset.y, fit.offset.z] } : {};
}
