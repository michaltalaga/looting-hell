import type { Json, JsonObject } from "../../editor/json.ts";
import type { Figure, FigureMove } from "../../stage/figure.ts";
import { bodyOf } from "./bodies.ts";

/**
 * All that a dressed figure's own models for the game are made from (`pipeline/dressed/`): the wardrobe's models it is put
 * together of, how they are coloured and shaped, and the moves it makes. What it holds hangs at its hands, so it is no part
 * of them. Two figures dressed alike have the same one, whatever they are called.
 */
export interface Outfit {
  readonly model: string;
  readonly hide: readonly string[];
  readonly tints: Readonly<Record<string, string>>;
  readonly worn: readonly { readonly model: string; readonly tints: Readonly<Record<string, string>> }[];
  readonly shapes: Readonly<Record<string, number>>;
  readonly moves: readonly Pick<FigureMove, "id" | "clip">[];
  /** Whether its body is all bones. */
  readonly fleshless: boolean;
}

/** What a figure is made from as its record stands, by the figure the wardrobe shows for it (`dressedFigure`). */
export function outfitOf(record: JsonObject, { model, hide = [], tints = {}, worn = [], shapes = {}, moves = [] }: Figure): Outfit {
  return {
    model,
    hide,
    tints,
    worn: worn.map((piece) => ({ model: piece.model, tints: piece.tints ?? {} })),
    shapes,
    moves: moves.map(({ id, clip }) => ({ id, clip })),
    fleshless: bodyOf(record).fleshless ?? false,
  };
}

/** An outfit as the plain JSON it is sent and kept as. */
export const outfitJson = (outfit: Outfit): Json => JSON.parse(JSON.stringify(outfit)) as Json;
