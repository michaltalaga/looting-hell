import { asArray, isJsonObject, textOf } from "../../../editor/json.ts";
import type { Json, JsonObject } from "../../../editor/json.ts";
import { SeededRandom } from "../../../../src/infrastructure/random/seededRandom.ts";
import { rgbOf } from "../colours.ts";
import type { CharacterKit, KitFigure } from "./characterKit.ts";

/** How likely each piece is to be swapped for another of its slot in a try. */
const SWAP_CHANCE = 0.5;

/**
 * Another try of a kit fighter, for when it wasn't right: some of its pieces swapped for others of their
 * slot, and its dyes shuffled among the colours it wears, picked by the try's variation, so each try comes
 * out differently and the same try the same. The plain fighter (variation 0) is left as it is.
 */
export function variedFighter(kit: CharacterKit, from: JsonObject, variation: number): JsonObject {
  const figure = figureOf(kit, from);
  if (variation === 0 || !figure) return from;
  const random = new SeededRandom(variation);
  const pieces = asArray(from["pieces"]).filter(isJsonObject);
  const colours = pieces.map((piece) => piece["colour"] ?? null).filter((colour) => colour !== null);
  const varied = pieces.map((piece) => {
    const swapped = random.next() < SWAP_CHANCE ? swappedPiece(kit, figure, piece, random) : piece;
    return piece["colour"] === null || piece["colour"] === undefined ? swapped : { ...swapped, colour: pick(colours, random) ?? null };
  });
  return { ...from, pieces: varied };
}

/** Which of the kit's base bodies the fighter is made on. */
function figureOf(kit: CharacterKit, from: JsonObject): KitFigure | null {
  const base = isJsonObject(from["base"]) ? textOf(from["base"]["model"]) : "";
  const figures = Object.keys(kit.bases) as KitFigure[];
  return figures.find((figure) => `${kit.folder}/${kit.bases[figure]}` === base) ?? null;
}

/** The piece swapped for another option of its slot, made for the same figure. */
function swappedPiece(kit: CharacterKit, figure: KitFigure, piece: JsonObject, random: SeededRandom): JsonObject {
  const slot = kit.slots.find((candidate) => candidate.id === textOf(piece["slot"]));
  const others = (slot?.options ?? []).filter((option) => `${kit.folder}/${option.models[figure]}` !== textOf(piece["model"]));
  const other = pick(others, random);
  if (!other) return piece;
  return { ...piece, model: `${kit.folder}/${other.models[figure]}`, skin: other.skin ? [...(rgbOf(other.skin) ?? [0, 0, 0])] : null };
}

function pick<T extends Json | object>(items: readonly T[], random: SeededRandom): T | undefined {
  return items[Math.floor(random.next() * items.length)];
}
