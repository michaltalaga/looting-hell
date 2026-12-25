import type { Json, JsonObject } from "../../editor/json.ts";
import type { Figure, FigureMove, Worn } from "../../stage/figure.ts";
import { bodyOf } from "./bodies.ts";
import { pieceOf, wardrobeModel } from "./figure.ts";
import type { InjuryMark } from "./slots.ts";

/** One of the wardrobe's models, and the colours of its meshes. */
export interface OutfitPiece {
  readonly model: string;
  readonly tints: Readonly<Record<string, string>>;
}

/**
 * All that a dressed figure's own models for the game are made from (`pipeline/dressed/`): the wardrobe's models it is put
 * together of, how they are coloured and shaped, and the moves it makes. What it holds hangs at its hands, so it is no part
 * of them. Two figures dressed alike have the same one, whatever they are called.
 */
export interface Outfit {
  readonly model: string;
  readonly hide: readonly string[];
  readonly tints: Readonly<Record<string, string>>;
  readonly worn: readonly OutfitPiece[];
  /** What each lasting injury adds to it once a fighter has it, by the injury's id. */
  readonly injuries: readonly (OutfitPiece & { readonly id: string })[];
  readonly shapes: Readonly<Record<string, number>>;
  readonly moves: readonly Pick<FigureMove, "id" | "clip">[];
  /** Whether its body is all bones. */
  readonly fleshless: boolean;
}

/** What a figure is made from as its record stands, by the figure the wardrobe shows for it (`dressedFigure`). */
export function outfitOf(record: JsonObject, { model, hide = [], tints = {}, worn = [], shapes = {}, moves = [] }: Figure): Outfit {
  const body = bodyOf(record);
  return {
    model,
    hide,
    tints,
    worn: worn.map((piece) => ({ model: piece.model, tints: piece.tints ?? {} })),
    injuries: (body.injuries ?? []).flatMap((mark) => markedWith(mark, body.id, worn)),
    shapes,
    moves: moves.map(({ id, clip }) => ({ id, clip })),
    fleshless: body.fleshless ?? false,
  };
}

/** What an injury adds to one who wears this: cut to its body, in the colours of what it is made to fit; none where it fits nothing worn. */
function markedWith({ id, piece }: InjuryMark, body: string, worn: readonly Worn[]): Outfit["injuries"] {
  if (typeof piece === "string") return [{ id, model: wardrobeModel(body, piece), tints: {} }];
  const fitted = Object.entries(piece).flatMap(([on, made]) => worn.filter(({ model }) => pieceOf(model) === on).map(({ tints = {} }) => ({ id, model: wardrobeModel(body, made), tints })));
  return fitted.slice(0, 1);
}

/** An outfit as the plain JSON it is sent and kept as. */
export const outfitJson = (outfit: Outfit): Json => JSON.parse(JSON.stringify(outfit)) as Json;
