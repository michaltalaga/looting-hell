import { hexOf } from "../../../editor/palette.ts";
import { normalOf } from "../kitStep.ts";
import type { PieceColours, PieceStep } from "../kitStep.ts";
import { averageColour, colourOf, contrast } from "../picture.ts";
import type { Picture, Rgba } from "../picture.ts";

type Inks = Pick<PieceColours, "ink" | "accent">;

/** What is written on a pale piece, and on a dark one: ink and dried blood, bone and dull gold. */
export const ON_PALE: Inks = { ink: "#1d130c", accent: "#6b1a10" };
export const ON_DARK: Inks = { ink: "#f0dcc4", accent: "#e0b868" };

/** Reads the piece's own colour off its middle half and picks those to write in on it: the ones that read better there. */
export const INK_STEP: PieceStep = {
  id: "ink",
  async run(work) {
    return { ...work, colours: coloursOf(normalOf(work)) };
  },
};

function coloursOf(picture: Picture): PieceColours {
  const middle = { x: Math.floor(picture.width / 4), y: Math.floor(picture.height / 4), width: Math.ceil(picture.width / 2), height: Math.ceil(picture.height / 2) };
  const paper: Rgba | null = averageColour(picture, middle);
  if (!paper) return { paper: null, ...ON_DARK };
  const reads = (inks: Inks) => contrast(colourOf(inks.ink), paper);
  return { paper: hexOf([paper[0], paper[1], paper[2]]), ...(reads(ON_PALE) >= reads(ON_DARK) ? ON_PALE : ON_DARK) };
}
