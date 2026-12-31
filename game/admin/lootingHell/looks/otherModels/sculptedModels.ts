import { WHOLE_FIGURES } from "../../../../src/composition/figureSets.ts";
import { WHOLE_FIGURE } from "../../../../src/domain/model/look.ts";
import type { JsonObject } from "../../../editor/json.ts";
import { idOf } from "../../../editor/json.ts";
import type { Figure } from "../../../stage/figure.ts";
import { figureInGame } from "../../gameFigures.ts";
import { bodyOf } from "../../wardrobe/bodies.ts";
import { BODY_PART, pieceOf } from "../../wardrobe/figure.ts";
import { outfitOf } from "../../wardrobe/outfit.ts";
import type { PixelFigures } from "../pixelFigures.ts";
import { HELD_IN_PIXELS } from "../pixelFigures.ts";
import type { OtherScene } from "../scene.ts";
import type { OtherModels } from "./otherModels.ts";

/** Where the models of what is held are. */
const HELD = "/models/wardrobe/held/";
/** What a model for pixel art calls the body itself, among the pieces it is made of. */
const BODY_PIECE = "body";
const MAKING = "Making it in pixel art…";

/** Figures sculpted for pixel art, each whole for what it has on: one dressed otherwise than the game's own is made here. */
export const SCULPTED_MODELS: OtherModels = {
  set: "pixel",
  sceneOf: ({ own, figure }, pixels) => () => figureInPixels(own, figure, pixels),
};

/** The same as the game's pixel looks draw it: the creature it is, or the model sculpted for them of what it has on. Until one that never had such a model has it, it shows as the wardrobe puts it together for ordinary 3D. */
export function figureInPixels(record: JsonObject, shown: Figure, pixels: PixelFigures): OtherScene {
  const { id, whole } = bodyOf(record);
  const creature = whole ? WHOLE_FIGURES.pixel(id) : null;
  if (creature) return { figures: [{ ...figureInGame(creature), part: BODY_PART, label: shown.label }], notes: [] };
  const { model, making, failed } = pixels.modelOf(idOf(record), outfitOf(record, shown));
  return {
    figures: [model ? sculptedAs(shown, model) : shown],
    ...(making === undefined ? {} : { making: making || MAKING }),
    notes: failed === undefined ? [] : [`It couldn't be made in pixel art as it is now: ${failed}`],
  };
}

/** A dressed figure in one model sculpted for pixel art, with what it holds as sculpted for it too. */
function sculptedAs({ model: body, part, worn = [], attached = [], moves = [], label }: Figure, model: string): Figure {
  const pieces = Object.fromEntries([[BODY_PIECE, part], ...worn.map((piece) => [pieceOf(piece.model), piece.part])]) as Record<string, string | undefined>;
  return {
    model,
    // The model the game has of it holds more: what its lasting injuries would leave.
    show: [WHOLE_FIGURE],
    body,
    pieces,
    attached: attached.map((held) => ({ ...held, model: held.model.replace(HELD, HELD_IN_PIXELS) })),
    // Its clips are named after the moves they show.
    moves: moves.map((move) => ({ ...move, clip: move.id })),
    label,
  };
}
